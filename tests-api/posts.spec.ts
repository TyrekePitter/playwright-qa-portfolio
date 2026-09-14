import { test, expect } from "@playwright/test";

// Target: https://jsonplaceholder.typicode.com
// Every assertion below traces to a response read on 2026-09-05.

test.describe("posts API", () => {
  test("a single post returns 200 with a JSON content type", async ({ request }) => {
    const res = await request.get("/posts/1");
    expect(res.status()).toBe(200);
    // Measured 2026-09-05: the header reads
    // "application/json; charset=utf-8". Strict equality against
    // "application/json" fails on this service.
    expect(res.headers()["content-type"]).toContain("application/json");
  });

  test("a post carries the four documented fields with the documented types", async ({ request }) => {
    const post = await (await request.get("/posts/1")).json();
    expect(typeof post.userId).toBe("number");
    expect(typeof post.id).toBe("number");
    expect(typeof post.title).toBe("string");
    expect(typeof post.body).toBe("string");
  });

  test("an unknown post id returns 404 and no post payload", async ({ request }) => {
    const res = await request.get("/posts/99999");
    expect(res.status()).toBe(404);
    // Measured 2026-09-05: the body is {} - an empty object, not an
    // error document. Asserting an "error" or "message" field fails.
    const body = await res.json();
    expect(body).not.toHaveProperty("id");
    expect(body).not.toHaveProperty("userId");
    expect(body).not.toHaveProperty("title");
    expect(body).not.toHaveProperty("body");
  });

  test("the collection returns an array whose every element matches the post schema", async ({ request }) => {
    const res = await request.get("/posts");
    expect(res.status()).toBe(200);
    const posts = await res.json();
    expect(Array.isArray(posts)).toBe(true);
    expect(posts.length).toBeGreaterThan(0);
    // Length is deliberately not pinned. 100 is the mock's fixture
    // size, not a contract.
    for (const post of posts) {
      expect(typeof post.userId).toBe("number");
      expect(typeof post.id).toBe("number");
      expect(typeof post.title).toBe("string");
      expect(typeof post.body).toBe("string");
    }
  });

  // CHARACTERIZATION TEST. This pins observed behavior; it does not
  // assert a requirement. jsonplaceholder is a documented mock backend
  // that fakes writes, so this is published behavior and not a defect.
  // Measured 2026-09-05: POST {"nonsense": 12345} returned 201 with the
  // undocumented field echoed back and an id assigned. If this target
  // is ever swapped for a validating API, this test fails - which is
  // the reason for pinning it.
  test("the posts endpoint accepts a payload containing no documented fields", async ({ request }) => {
    const res = await request.post("/posts", { data: { nonsense: 12345 } });
    expect(res.status()).toBe(201);
    const created = await res.json();
    expect(created.nonsense).toBe(12345);
    // id is asserted present and numeric, never as 101 - that value is
    // computed off the mock's fixture size and is an implementation
    // detail of the stand-in.
    expect(typeof created.id).toBe("number");
  });

  // Measured 2026-09-14: a body that is not parseable JSON, declared as
  // application/json, returns 500 with a text/html body carrying a
  // SyntaxError stack trace. A malformed request body is a client error
  // and 400 is the correct response; 500 is what this service returns.
  // This test pins what the service does, and it fails if that changes -
  // including if it changes to the correct 400, which is when someone
  // should read this comment and update the expectation deliberately.
  test("an unparseable JSON body returns 500 with a non-JSON error body", async ({ request }) => {
    const res = await request.post("/posts", {
      headers: { "content-type": "application/json" },
      data: '{"title": "x", ',
    });
    expect(res.status()).toBe(500);
    // Deliberately not res.json(). This response is text/html, so
    // parsing it throws before any assertion could run. The failure
    // would report a parse error rather than the wrong status.
    expect(res.headers()["content-type"]).toContain("text/html");
    expect(await res.text()).toContain("SyntaxError");
  });

  // Measured 2026-09-14: a non-numeric id and a negative id both return
  // 404 with {} - the same response as the well-formed but absent id
  // tested above. Three input partitions, one outcome. The property
  // worth pinning is that the service does not distinguish malformed
  // from absent, and reveals nothing different for either. Two cases
  // generated at collection time so each reports independently.
  for (const id of ["abc", "-1"]) {
    test(`a malformed post id (${id}) returns 404 with an empty object`, async ({ request }) => {
      const res = await request.get(`/posts/${id}`);
      expect(res.status()).toBe(404);
      expect(res.headers()["content-type"]).toContain("application/json");
      expect(await res.json()).toEqual({});
    });
  }

  // CHARACTERIZATION TEST. Measured 2026-09-14: a POST with no body at
  // all returns 201 with an assigned id, and a POST whose documented
  // field names carry wrong types returns 201 and echoes them back
  // unchanged. Distinct from the undocumented-field test above: that
  // one proves an extra field is accepted, these prove the documented
  // fields are not type-checked and that a body is not required at all.
  // A validating API would reject both.
  test("the posts endpoint requires no body and validates no field types", async ({ request }) => {
    const empty = await request.post("/posts");
    expect(empty.status()).toBe(201);
    expect(typeof (await empty.json()).id).toBe("number");

    const wrongTypes = await request.post("/posts", {
      data: { title: 12345, userId: "abc", body: null },
    });
    expect(wrongTypes.status()).toBe(201);
    const created = await wrongTypes.json();
    expect(created.title).toBe(12345);
    expect(created.userId).toBe("abc");
    expect(created.body).toBeNull();
  });
});

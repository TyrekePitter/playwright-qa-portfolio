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
});

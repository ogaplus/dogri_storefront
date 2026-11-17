// Run with: node src/lib/chat/intents.test.mjs   (Node 22.18+ loads the .ts file directly)
import assert from "node:assert/strict";
import test from "node:test";
import { parseMessage, mergeFollowUp } from "./intents.ts";

const intent = (text) => parseMessage(text).intent;

test("intents in English", () => {
  const cases = {
    "hi": "greeting",
    "Hello there": "greeting",
    "thanks a lot": "thanks",
    "bye": "bye",
    "Track my order": "tracking",
    "where is my order #DG-1234": "tracking",
    "my order is late": "tracking",
    "Shipping & delivery": "shipping",
    "how long does delivery take?": "shipping",
    "do you ship outside India": "shipping",
    "Returns & exchange": "returns",
    "can I get a refund": "returns",
    "I received a damaged kurta": "returns",
    "I want to change the size": "returns",
    "Size help": "size",
    "what is the size chart": "size",
    "talk to a human": "human",
    "Talk to customer care": "human",
    "can you call me back": "human",
    "what are your office hours": "hours",
    "are you open now": "hours",
    "where is your store address": "contact",
    "do you accept UPI": "payment",
    "is cash on delivery available": "payment",
    "any discount code": "discount",
    "I want to cancel my order": "cancel_change",
    "I can't log in": "account",
    "show me green cotton kurta sets": "product",
    "kurta set under 1500": "product",
    "do you have anarkali": "product",
    "new arrivals": "product",
    "tell me about the brand": "about",
    "privacy policy": "privacy",
    "terms and conditions": "terms",
  };
  for (const [text, expected] of Object.entries(cases)) {
    assert.equal(intent(text), expected, `"${text}" -> ${intent(text)}`);
  }
});

test("intents in Hinglish", () => {
  const cases = {
    "delivery kab hogi": "shipping",
    "kitne din me delivery hoti hai": "shipping",
    "mera order kahan hai": "tracking",
    "order kab aayega": "tracking",
    "paisa wapas kaise milega": "returns",
    "kurta wapas karna hai": "returns",
    "size badalna hai": "returns",
    "size kaunsa lena chahiye": "size",
    "mujhe gulabi kurta chahiye": "product",
    "hara kurta set dikhao": "product",
    "1500 se kam ke kurte dikhao": "product",
    "customer care se baat karni hai": "human",
    "aapka timing kya hai": "hours",
    "shukriya": "thanks",
    "namaste": "greeting",
    "order cancel karna hai": "cancel_change",
  };
  for (const [text, expected] of Object.entries(cases)) {
    assert.equal(intent(text), expected, `"${text}" -> ${intent(text)}`);
  }
});

test("product filters", () => {
  const f = parseMessage("show me pink or green cotton kurta set under 1,500 in size M").filters;
  const labels = f.groups.map((g) => `${g.kind}:${g.label}`).sort();
  assert.deepEqual(labels, ["colour:pink / green", "fabric:cotton", "type:kurta"]);
  assert.equal(f.maxPrice, 1500);
  assert.deepEqual(f.sizes, ["M"]);

  const hindi = parseMessage("1500 se kam ka hara kurta").filters;
  assert.equal(hindi.maxPrice, 1500);
  assert.equal(hindi.groups.find((g) => g.kind === "colour")?.label, "green");

  const over = parseMessage("anarkali above 2000").filters;
  assert.equal(over.minPrice, 2000);
  assert.equal(over.maxPrice, null);

  const k = parseMessage("kurta under 1.5k").filters;
  assert.equal(k.maxPrice, 1500);

  const sale = parseMessage("kurta sale").filters;
  assert.equal(sale.onSale, true);

  const unknown = parseMessage("printed palazzo set").filters;
  assert.deepEqual(unknown.terms, ["printed", "palazzo"]);
});

test("a size request with a type is a product search; a size question is not", () => {
  assert.equal(intent("green kurta set in M"), "product");
  assert.equal(intent("which size should I take"), "size");
  assert.equal(intent("size guide"), "size");
});

test("topic hints pick the right policy section", () => {
  assert.deepEqual(parseMessage("how much is shipping").topics, ["charges"]);
  assert.deepEqual(parseMessage("refund kitne din me aayega").topics, ["refund"]);
  assert.deepEqual(parseMessage("can I exchange for another size").topics, ["exchanges"]);
  assert.ok(parseMessage("how long will delivery take").topics.includes("how long"));
});

test("follow-ups inherit earlier filters", () => {
  const earlier = parseMessage("cotton kurta set").filters;
  const now = parseMessage("in green").filters;
  const merged = mergeFollowUp(now, earlier);
  const labels = merged.groups.map((g) => g.label).sort();
  assert.deepEqual(labels, ["cotton", "green", "kurta"]);
});

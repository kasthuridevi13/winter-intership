import add from './math.js';

test("Adding two numbers", () => {
    expect(add(2, 3)).toBe(5);
});
import type { Area } from "./types";
export default {
  slug: "bits-and-maths", title: "Bits and maths", rail: "data", demo: "own",
  intro: "Numbers in a computer have a fixed width, and that has consequences. A little number theory also turns some slow loops into one-line answers.",
  groups: [
    { name: "How numbers are stored", topics: [
      ["Binary representation", "Each position is worth twice the one to its right. Most decimal fractions, such as 0.1, have no exact binary form."],
      ["Signed integers and two's complement", "The top bit counts as negative, so one adder handles both signs. To negate, flip every bit and add one."],
      ["Overflow and integer boundaries", "Eight signed bits run from -128 to 127, so negating -128 gives -128 again. JavaScript numbers are exact only up to 2⁵³."],
    ] },
    { name: "Working with bits", topics: [
      ["AND, OR, XOR and NOT", "AND keeps shared bits, OR combines, XOR marks differences and NOT flips all. JavaScript applies them to 32-bit signed values."],
      ["Shifts and masks", "Shifting left by k multiplies by 2 to the k until bits fall off. A signed right shift copies the sign; an unsigned one fills with zeros."],
      ["Set, clear, toggle and test a bit", "Build a mask with 1 << i, then OR sets, AND with the inverse clears, XOR toggles and AND tests."],
      ["Counting set bits", "x & (x - 1) removes the lowest set bit, so the loop runs once per set bit. Most processors also have an instruction for it."],
      ["Power of two checks", "A power of two has exactly one set bit, so x & (x - 1) is zero. Exclude zero itself, which passes the same test."],
      ["XOR cancellation", "A value XORed with itself is zero and order is irrelevant. XOR a list where all but one value appears twice, and that one remains."],
      ["Subsets as bitmasks", "Count from 0 to 2ⁿ - 1 and read each number as a set. Bit i says whether item i is included."],
      ["Gray code", "Neighbouring values differ by one bit, so a sensor read mid-change is off by one step at most. The formula is i XOR i >> 1."],
    ] },
    { name: "Number theory", topics: [
      ["GCD and LCM", "The two are linked: a times b equals GCD times LCM. Divide before multiplying to keep the intermediate value small."],
      ["Euclidean algorithm", "Replace the pair (a, b) with (b, a mod b) until b is zero. The number of steps grows with the count of digits."],
      ["Prime testing and the sieve", "Trial division need only reach the square root. A sieve marks multiples starting at p squared and finds all primes up to n."],
      ["Modular arithmetic", "Reduce after every addition and multiplication to avoid overflow. Many languages give a negative remainder for negative input, so add the modulus."],
      ["Modular inverse and Fermat's little theorem", "Division becomes multiplication by an inverse. For a prime p, that inverse is a to the power p - 2, provided p does not divide a."],
      ["Fast exponentiation", "Square the base and multiply it in where the exponent has a set bit. A billionth power takes about thirty squarings."],
      ["Matrix exponentiation", "Write a linear recurrence as a matrix and raise it to a power. The nth Fibonacci number then needs only log n multiplications."],
    ] },
    { name: "Counting and chance", topics: [
      ["Combinatorics basics", "Multiply independent choices, and divide by k! when order is irrelevant. Decide first whether repeats are allowed."],
      ["Fast nCr modulo a prime", "Precompute factorials and inverse factorials once, and each query is two multiplications. This needs n smaller than the prime."],
      ["Inclusion-exclusion", "Add the single sets, subtract the pairs, add back the triples. With many sets the number of terms doubles each time."],
      ["Pigeonhole principle", "With more items than boxes, two must share. It proves that no lossless compressor can shrink every possible file."],
      ["Probability and expected value", "Expected values add up even when events depend on each other. That shortcut avoids listing every combined outcome."],
    ] },
  ],
} satisfies Area;

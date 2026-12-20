const assert = require("assert");
const {
  calculateBalances,
  simplifyDebts,
  computeExpenseShares,
  toCents,
} = require("../utils/settleUp");

console.log("Running Hisabify calculation unit tests...");

// Test 1: Equal Split with exact penny/paise rounding (100 / 3)
(function testEqualSplitRounding() {
  const members = [{ _id: "u1" }, { _id: "u2" }, { _id: "u3" }];
  const expense = {
    paidBy: "u1",
    amount: 100,
    splitType: "EQUAL",
    splitAmong: ["u1", "u2", "u3"],
  };

  const shares = computeExpenseShares(expense, members);
  const sumCents = Object.values(shares).reduce((s, v) => s + toCents(v), 0);
  assert.strictEqual(sumCents, 10000, "Shares must sum to exactly 100.00");
  assert.strictEqual(shares.u1, 33.34);
  assert.strictEqual(shares.u2, 33.33);
  assert.strictEqual(shares.u3, 33.33);

  const balances = calculateBalances(members, [expense], []);
  assert.strictEqual(balances.u1, 66.66);
  assert.strictEqual(balances.u2, -33.33);
  assert.strictEqual(balances.u3, -33.33);
  const balSum = Object.values(balances).reduce((s, v) => s + toCents(v), 0);
  assert.strictEqual(balSum, 0, "Sum of balances must be exactly 0");
  console.log("PASS Test 1: Equal split exact rounding");
})();

// Test 2: Exact Split
(function testExactSplit() {
  const members = [{ _id: "u1" }, { _id: "u2" }, { _id: "u3" }];
  const expenses = [
    {
      paidBy: "u1",
      amount: 100,
      splitType: "EXACT",
      splitDetails: [
        { user: "u1", amount: 20 },
        { user: "u2", amount: 50 },
        { user: "u3", amount: 30 },
      ],
    },
  ];

  const balances = calculateBalances(members, expenses, []);
  assert.strictEqual(balances.u1, 80);
  assert.strictEqual(balances.u2, -50);
  assert.strictEqual(balances.u3, -30);

  const transactions = simplifyDebts(balances);
  assert.strictEqual(transactions.length, 2);
  console.log("PASS Test 2: Exact split");
})();

// Test 3: Percentage Split with Largest Remainder rounding
(function testPercentageSplit() {
  const members = [{ _id: "u1" }, { _id: "u2" }, { _id: "u3" }];
  const expense = {
    paidBy: "u1",
    amount: 100,
    splitType: "PERCENTAGE",
    splitDetails: [
      { user: "u1", percentage: 33.33 },
      { user: "u2", percentage: 33.33 },
      { user: "u3", percentage: 33.34 },
    ],
  };

  const shares = computeExpenseShares(expense, members);
  const sumCents = Object.values(shares).reduce((s, v) => s + toCents(v), 0);
  assert.strictEqual(sumCents, 10000, "Percentage shares must sum to exactly 100.00");
  console.log("PASS Test 3: Percentage split with exact rounding");
})();

// Test 4: Shares Ratio Split (2:1:1)
(function testSharesSplit() {
  const members = [{ _id: "u1" }, { _id: "u2" }, { _id: "u3" }];
  const expense = {
    paidBy: "u2",
    amount: 400,
    splitType: "SHARES",
    splitDetails: [
      { user: "u1", shares: 2 },
      { user: "u2", shares: 1 },
      { user: "u3", shares: 1 },
    ],
  };

  const shares = computeExpenseShares(expense, members);
  assert.strictEqual(shares.u1, 200);
  assert.strictEqual(shares.u2, 100);
  assert.strictEqual(shares.u3, 100);

  const balances = calculateBalances(members, [expense], []);
  assert.strictEqual(balances.u1, -200);
  assert.strictEqual(balances.u2, 300);
  assert.strictEqual(balances.u3, -100);
  console.log("PASS Test 4: Shares ratio split");
})();

// Test 5: Debt simplification & settlement reduction
(function testSettlements() {
  const members = [{ _id: "a" }, { _id: "b" }, { _id: "c" }];
  const expenses = [
    { paidBy: "a", amount: 300, splitType: "EQUAL", splitAmong: ["a", "b", "c"] },
    { paidBy: "b", amount: 150, splitType: "EQUAL", splitAmong: ["a", "b", "c"] },
  ];
  const settlements = [{ from: "c", to: "a", amount: 150 }];

  const balances = calculateBalances(members, expenses, settlements);
  assert.strictEqual(balances.a, 0);
  assert.strictEqual(balances.b, 0);
  assert.strictEqual(balances.c, 0);

  const txns = simplifyDebts(balances);
  assert.strictEqual(txns.length, 0);
  console.log("PASS Test 5: Settlements & full zero-out");
})();

console.log("All Hisabify math tests passed!");

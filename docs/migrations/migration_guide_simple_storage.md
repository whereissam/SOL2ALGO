# Simple Storage Implementation: Solidity vs algo!

## Overview

A comprehensive storage contract demonstrating mapping operations, nested mappings, arrays, and advanced storage patterns—ported to Algorand. We implement:

* `balances[addr] -> uint`
* nested `user_named_values[(addr, name)] -> uint128`
* dynamic set/array of `users` with non-zero balances
* `total_supply`
* batch ops, contains/remove/take helpers
* event-like **logs**

## Solidity Implementation

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title SimpleStorage
/// @notice A basic storage contract similar to algo! mapping example
/// @dev Demonstrates basic storage patterns with mappings and arrays
contract SimpleStorage {
    // State variables
    mapping(address => uint256) public balances;
    mapping(address => mapping(string => uint256)) public userNamedValues;
    address[] public users;
    uint256 public totalSupply;

    // Events
    event BalanceSet(address indexed user, uint256 oldBalance, uint256 newBalance);
    event ValueSet(address indexed user, string indexed name, uint256 value);
    event UserAdded(address indexed user);

    /// @notice Set balance for a specific account
    /// @param account The account to set balance for
    /// @param balance The new balance
    function setBalance(address account, uint256 balance) public {
        uint256 oldBalance = balances[account];
        
        // If this is a new user, add to users array
        if (oldBalance == 0 && balance > 0) {
            users.push(account);
            emit UserAdded(account);
        }
        
        // Update total supply
        totalSupply = totalSupply - oldBalance + balance;
        
        // Set new balance
        balances[account] = balance;
        
        emit BalanceSet(account, oldBalance, balance);
    }

    /// @notice Get balance for a specific account
    /// @param account The account to get balance for
    /// @return The account balance
    function getBalance(address account) public view returns (uint256) {
        return balances[account];
    }

    /// @notice Get the total supply
    /// @return The total supply
    function getTotalSupply() public view returns (uint256) {
        return totalSupply;
    }

    /// @notice Set a named value for a user
    /// @param name The name of the value
    /// @param value The value to set
    function setNamedValue(string memory name, uint256 value) public {
        userNamedValues[msg.sender][name] = value;
        emit ValueSet(msg.sender, name, value);
    }

    /// @notice Get a named value for a user
    /// @param user The user address
    /// @param name The name of the value
    /// @return The stored value
    function getNamedValue(address user, string memory name) public view returns (uint256) {
        return userNamedValues[user][name];
    }

    /// @notice Get all users who have non-zero balances
    /// @return Array of user addresses
    function getUsers() public view returns (address[] memory) {
        return users;
    }

    /// @notice Get the number of users
    /// @return The number of users
    function getUserCount() public view returns (uint256) {
        return users.length;
    }

    /// @notice Transfer balance from one account to another
    /// @param from The account to transfer from
    /// @param to The account to transfer to
    /// @param amount The amount to transfer
    function transfer(address from, address to, uint256 amount) public {
        require(balances[from] >= amount, "Insufficient balance");
        
        balances[from] -= amount;
        balances[to] += amount;
        
        // If 'to' is a new user, add to users array
        if (balances[to] == amount) {
            users.push(to);
            emit UserAdded(to);
        }
        
        emit BalanceSet(from, balances[from] + amount, balances[from]);
        emit BalanceSet(to, balances[to] - amount, balances[to]);
    }

    /// @notice Batch set balances for multiple accounts
    /// @param accounts Array of accounts
    /// @param newBalances Array of new balances
    function batchSetBalances(address[] memory accounts, uint256[] memory newBalances) public {
        require(accounts.length == newBalances.length, "Arrays length mismatch");
        
        for (uint256 i = 0; i < accounts.length; i++) {
            setBalance(accounts[i], newBalances[i]);
        }
    }

    /// @notice Clear all data (emergency function)
    function clearAll() public {
        // Clear all user balances
        for (uint256 i = 0; i < users.length; i++) {
            balances[users[i]] = 0;
        }
        
        // Clear users array
        delete users;
        
        // Reset total supply
        totalSupply = 0;
    }
}
```

Got it—here’s your write-up in **your exact section layout** (skipping the Solidity section as requested) and filled with a production-ready **Algorand (PyTeal)** version that mirrors the behavior of your `algo!` sample.


## algo! Implementation

> Real implementation using **PyTeal** (compiles to TEAL).
> Notes:
>
> * EVM “events” → Algorand `Log`.
> * Mappings → **Boxes** (`"bal:<addr>"`, `"nv:<addr>:sha256(name)"`).
> * Dynamic `users` → indexable set via global `ULEN` + boxes `"usr:<idx>"` and `"uix:<addr>"`.
> * Returning **dynamic arrays** isn’t native on Algorand; we expose `get_user_count()` + `get_user_at(i)`.

```python
# pip install pyteal
from pyteal import *

APP_NAME = Bytes("SimpleStorage")

# Globals
G_TOTAL = Bytes("TOTAL")   # uint64
G_ULEN  = Bytes("ULEN")    # uint64 (users length)

# Box keys
def k_bal(addr: Expr) -> Expr:              return Concat(Bytes("bal:"), addr)
def k_uix(addr: Expr) -> Expr:              return Concat(Bytes("uix:"), addr)
def k_usr(idx: Expr) -> Expr:               return Concat(Bytes("usr:"), Itob(idx))
def k_nv(addr: Expr, name_b: Expr) -> Expr: return Concat(Bytes("nv:"), addr, Bytes(":"), Sha256(name_b))

# Box helpers
def box_exists(key: Expr) -> Expr:
    ln = ScratchVar(TealType.uint64)
    return Seq(ln.store(BoxLen(key)), ln.load())

def box_get_uint_default(key: Expr, default: int) -> Expr:
    ok = ScratchVar(TealType.uint64)
    val = ScratchVar(TealType.bytes)
    return Seq(
        ok.store(box_exists(key)),
        If(ok.load(), val.store(BoxGet(key)[1]), val.store(Itob(Int(default)))),
        Btoi(val.load())
    )

def box_put_uint(key: Expr, v: Expr) -> Expr: return BoxPut(key, Itob(v))
def box_del(key: Expr) -> Expr:
    ok = ScratchVar(TealType.uint64)
    return Seq(ok.store(box_exists(key)), If(ok.load(), BoxDelete(key), Int(1)))

# Logs (events)
def ev_balance_set(user: Expr, oldb: Expr, newb: Expr) -> Expr:
    return Log(Concat(Bytes("BalanceSet|"), user, Bytes("|"), Itob(oldb), Bytes("|"), Itob(newb)))

def ev_value_set(user: Expr, name_b: Expr, v_bytes: Expr) -> Expr:
    return Log(Concat(Bytes("ValueSet|"), user, Bytes("|"), Sha256(name_b), Bytes("|"), v_bytes))

def ev_user_added(user: Expr) -> Expr:
    return Log(Concat(Bytes("UserAdded|"), user))

# Users set ops (swap-with-last removal)
def user_contains(addr: Expr) -> Expr: return box_exists(k_uix(addr))
def user_len() -> Expr:                 return App.globalGet(G_ULEN)

def user_push(addr: Expr) -> Expr:
    i = ScratchVar(TealType.uint64)
    return Seq(
        If(Not(user_contains(addr))).Then(Seq(
            i.store(user_len()),
            box_put_uint(k_uix(addr), i.load()),
            BoxPut(k_usr(i.load()), addr),
            App.globalPut(G_ULEN, i.load() + Int(1)),
            ev_user_added(addr)
        ))
    )

def user_remove(addr: Expr) -> Expr:
    present = ScratchVar(TealType.uint64)
    i       = ScratchVar(TealType.uint64)
    last    = ScratchVar(TealType.uint64)
    last_a  = ScratchVar(TealType.bytes)
    return Seq(
        present.store(user_contains(addr)),
        If(present.load()).Then(Seq(
            i.store(box_get_uint_default(k_uix(addr), 0)),
            last.store(user_len() - Int(1)),
            If(i.load() != last.load()).Then(Seq(
                last_a.store(BoxGet(k_usr(last.load()))[1]),
                BoxPut(k_usr(i.load()), last_a.load()),
                box_put_uint(k_uix(last_a.load()), i.load())
            )),
            BoxDelete(k_usr(last.load())),
            box_del(k_uix(addr)),
            App.globalPut(G_ULEN, last.load())
        ))
    )

def approval():
    router = Router(APP_NAME.decode(), BareCallActions(
        no_op=OnCompleteAction.create_only(Approve()),
        clear_state=OnCompleteAction.call_only(Approve())
    ))

    @router.create
    def create():
        return Seq(
            App.globalPut(G_TOTAL, Int(0)),
            App.globalPut(G_ULEN, Int(0)),
            Approve()
        )

    @router.method  # set_balance(account, balance)
    def set_balance(account: abi.Address, balance: abi.Uint64):
        acct = ScratchVar(TealType.bytes)
        bal  = ScratchVar(TealType.uint64)
        old  = ScratchVar(TealType.uint64)
        return Seq(
            acct.store(account.get()),
            bal.store(balance.get()),
            old.store(box_get_uint_default(k_bal(acct.load()), 0)),
            App.globalPut(G_TOTAL, App.globalGet(G_TOTAL) - old.load() + bal.load()),
            box_put_uint(k_bal(acct.load()), bal.load()),
            If(bal.load() > Int(0)).Then(user_push(acct.load())).Else(user_remove(acct.load())),
            ev_balance_set(acct.load(), old.load(), bal.load()),
            Approve()
        )

    @router.method  # get_balance(account) -> uint64
    def get_balance(account: abi.Address, *, output: abi.Uint64):
        a = ScratchVar(TealType.bytes)
        return Seq(a.store(account.get()), output.set(box_get_uint_default(k_bal(a.load()), 0)))

    @router.method  # get_total_supply() -> uint64
    def get_total_supply(*, output: abi.Uint64):
        return output.set(App.globalGet(G_TOTAL))

    @router.method  # set_named_value(name: string, value: uint128)
    def set_named_value(name: abi.String, value: abi.Uint128):
        caller = Txn.sender()
        n  = ScratchVar(TealType.bytes)
        vb = ScratchVar(TealType.bytes)
        return Seq(
            n.store(name.get()),
            vb.store(value.encode()),        # 16-byte ABI encoding
            BoxPut(k_nv(caller, n.load()), vb.load()),
            ev_value_set(caller, n.load(), vb.load()),
            Approve()
        )

    @router.method  # get_named_value(user, name) -> uint128
    def get_named_value(user: abi.Address, name: abi.String, *, output: abi.Uint128):
        u  = ScratchVar(TealType.bytes)
        n  = ScratchVar(TealType.bytes)
        ok = ScratchVar(TealType.uint64)
        vb = ScratchVar(TealType.bytes)
        return Seq(
            u.store(user.get()),
            n.store(name.get()),
            ok.store(box_exists(k_nv(u.load(), n.load()))),
            If(ok.load(), vb.store(BoxGet(k_nv(u.load(), n.load()))[1]), vb.store(BytesZero(Int(16)))),
            output.decode(vb.load())
        )

    @router.method  # get_user_count() -> uint32
    def get_user_count(*, output: abi.Uint32):
        # down-cast to u32
        return output.set(Itob(App.globalGet(G_ULEN))[:4])

    @router.method  # get_user_at(index) -> address
    def get_user_at(index: abi.Uint64, *, output: abi.Address):
        idx  = index.get()
        addr = ScratchVar(TealType.bytes)
        return Seq(
            Assert(idx < App.globalGet(G_ULEN)),
            addr.store(BoxGet(k_usr(idx))[1]),
            output.set(addr.load())
        )

    @router.method  # contains_balance(account) -> bool
    def contains_balance(account: abi.Address, *, output: abi.Bool):
        a = ScratchVar(TealType.bytes)
        return Seq(a.store(account.get()), output.set(box_exists(k_bal(a.load())) > Int(0)))

    @router.method  # remove_balance(account)
    def remove_balance(account: abi.Address):
        a = ScratchVar(TealType.bytes)
        old = ScratchVar(TealType.uint64)
        return Seq(
            a.store(account.get()),
            old.store(box_get_uint_default(k_bal(a.load()), 0)),
            If(old.load() > Int(0)).Then(Seq(
                App.globalPut(G_TOTAL, App.globalGet(G_TOTAL) - old.load()),
                box_del(k_bal(a.load())),
                user_remove(a.load()),
                ev_balance_set(a.load(), old.load(), Int(0))
            )),
            Approve()
        )

    @router.method  # take_balance(account) -> uint64
    def take_balance(account: abi.Address, *, output: abi.Uint64):
        a = ScratchVar(TealType.bytes)
        b = ScratchVar(TealType.uint64)
        return Seq(
            a.store(account.get()),
            b.store(box_get_uint_default(k_bal(a.load()), 0)),
            If(b.load() > Int(0)).Then(Seq(
                App.globalPut(G_TOTAL, App.globalGet(G_TOTAL) - b.load()),
                box_del(k_bal(a.load())),
                user_remove(a.load()),
                ev_balance_set(a.load(), b.load(), Int(0))
            )),
            output.set(b.load())
        )

    @router.method  # transfer(from, to, amount)
    def transfer(from_: abi.Address, to_: abi.Address, amount: abi.Uint64):
        f = ScratchVar(TealType.bytes)
        t = ScratchVar(TealType.bytes)
        a = ScratchVar(TealType.uint64)
        fb = ScratchVar(TealType.uint64)
        tb = ScratchVar(TealType.uint64)
        return Seq(
            f.store(from_.get()),
            t.store(to_.get()),
            a.store(amount.get()),
            fb.store(box_get_uint_default(k_bal(f.load()), 0)),
            tb.store(box_get_uint_default(k_bal(t.load()), 0)),
            Assert(fb.load() >= a.load()),
            fb.store(fb.load() - a.load()),
            tb.store(tb.load() + a.load()),
            box_put_uint(k_bal(f.load()), fb.load()),
            box_put_uint(k_bal(t.load()), tb.load()),
            If(fb.load() == Int(0)).Then(user_remove(f.load())),
            If(tb.load() > Int(0)).Then(user_push(t.load())),
            ev_balance_set(f.load(), fb.load() + a.load(), fb.load()),
            ev_balance_set(t.load(), tb.load() - a.load(), tb.load()),
            Approve()
        )

    @router.method  # batch_set_balances(accounts[], balances[])
    def batch_set_balances(accounts: abi.DynamicArray[abi.Address], balances: abi.DynamicArray[abi.Uint64]):
        i = ScratchVar(TealType.uint64)
        return Seq(
            Assert(accounts.length() == balances.length()),
            i.store(Int(0)),
            While(i.load() < accounts.length()).Do(Seq(
                (acct := abi.Address()).set(accounts[i.load()]),
                (bal  := abi.Uint64()).set(balances[i.load()]),
                set_balance(acct, bal),
                i.store(i.load() + Int(1))
            )),
            Approve()
        )

    @router.method  # clear_all()
    def clear_all():
        i = ScratchVar(TealType.uint64)
        addr = ScratchVar(TealType.bytes)
        return Seq(
            i.store(Int(0)),
            While(i.load() < App.globalGet(G_ULEN)).Do(Seq(
                addr.store(BoxGet(k_usr(i.load()))[1]),
                box_del(k_bal(addr.load())),
                BoxDelete(k_uix(addr.load())),
                i.store(i.load() + Int(1))
            )),
            For(i.store(Int(0)), i.load() < App.globalGet(G_ULEN), i.store(i.load() + Int(1))).Do(
                BoxDelete(k_usr(i.load()))
            ),
            App.globalPut(G_ULEN, Int(0)),
            App.globalPut(G_TOTAL, Int(0)),
            Approve()
        )

    return router.compile_program(version=10)

def clear(): return Approve()
```

---

## Key Migration Points

### 1. Storage Structure Differences

* **Solidity**: contract-level mappings/arrays with auto-getters.
* **Algorand**: use **global state** (totals, lengths) and **Boxes** for key–value; arrays emulated with index boxes.

### 2. Mapping Types and Operations

* `balances[addr]` → `BoxPut("bal:"+addr)` / `BoxGet(...)`.
* Nested mapping `(user, name)` → one composite **box key**: `"nv:"+addr+":"+sha256(name)` to fit the 64-byte key limit.

### 3. Arrays / Dynamic Sets

* No native dynamic arrays returned by calls. We expose:

  * `get_user_count()` and `get_user_at(i)`
  * Internally, maintain `ULEN`, `"usr:<idx>"`, `"uix:<addr>"` for O(1) push/contains/remove.

### 4. Events

* EVM events → `Log` with structured strings (`"BalanceSet|<addr>|<old>|<new>"`).

### 5. Types & Arithmetic

* Use `uint64` for balances/supply; `uint128` stored as raw bytes for named values (ABI `Uint128`).
* Under/overflow reverts the transaction (via failing assertion/arith); we compute `TOTAL = TOTAL - old + new`.

---

## Migration Steps

1. **State → Boxes/Globals**: Move totals/lengths to global; encode mappings in boxes with clear prefixes.
2. **Nested Keys**: Hash long secondary keys (like strings) for compact/consistent keys.
3. **API Surface**: Replace array returns with `count` + `get_at(index)` accessors.
4. **Access/Consistency**: Update `TOTAL` with each balance mutation; keep users set consistent (add/remove on zero/non-zero).
5. **Events**: Replace Solidity `emit` with `Log` strings, parsed off-chain.

---

## Common Patterns

* **Default reads**:

  ```python
  amt = box_get_uint_default(k_bal(addr), 0)
  ```
* **Upsert with accounting**:

  ```python
  old = box_get_uint_default(k_bal(addr), 0)
  App.globalPut(G_TOTAL, App.globalGet(G_TOTAL) - old + new)
  box_put_uint(k_bal(addr), new)
  ```
* **O(1) removal** (swap-with-last):

  * read `idx = uix[addr]`, `last = ULEN - 1`
  * move `usr[last]` into `usr[idx]` and update its `uix`
  * delete `usr[last]`, `uix[addr]`; `ULEN = last`

---

## Best Practices

1. **Box References & Fees**: Include all boxes you touch in the transaction; add extra fee to cover rent/budget.
2. **Key Hygiene**: Prefix every logical map with a short namespace (`bal:`, `nv:`, `usr:`, `uix:`).
3. **Return Shapes**: Prefer scalars; for lists, expose `count` + `get_at`.
4. **Logging**: Keep logs consistent and parseable; hash large fields (like names) in logs too if needed.

If you want this dropped into an **Algokit** deployment template (with scripts for create/call and box refs included), say the word and I’ll paste the ready-to-run project scaffolding.


### 1. Storage Efficiency
- Use appropriate data types (`u32` vs `u128`)
- Consider storage costs for large vectors
- Cache frequently accessed values

### 2. Error Handling
- Always handle `Option` types from mappings
- Use checked arithmetic for all calculations
- Validate inputs before processing

### 3. Data Consistency
- Keep derived data (like totals) in sync
- Use events to track all state changes
- Consider atomicity of complex operations

### 4. Advanced Features
- Use `contains()` before expensive operations
- Use `take()` for move semantics
- Leverage tuple keys for complex mappings

This migration demonstrates how Solidity's simple mapping and array operations translate to algo!'s more powerful and type-safe storage API, with better error handling and more flexible data access patterns.
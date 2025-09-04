# ERC20 Implementation: Solidity vs Algrand

## Overview

ERC20 is the standard for fungible tokens on Ethereum, implemented as smart contracts. On Algorand, the equivalent is the Algorand Standard Asset (ASA), which is natively supported by the protocol and does not require a smart contract for basic token functionality. For advanced use cases, Algorand offers ARC-20 (Smart Contract Token Specification), which closely mirrors ERC-20’s interface but is implemented as a smart contract on Algorand. There is also ARC-20 (Smart ASA), which allows a smart contract to control an ASA, providing more flexibility and business logic enforcement[ARC-20 Spec](https://dev.algorand.co/arc-standards/arc-0020/#_top).


## Solidity Implementation

On Ethereum, ERC20 tokens are implemented as Solidity smart contracts. The contract defines functions such as `transfer`, `approve`, `transferFrom`, and maintains balances and allowances in contract storage. Decimals and freeze logic (if any) are implemented within the contract.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title SimpleERC20
/// @notice A simple ERC20 token implementation similar to Algo! ERC20 example
/// @dev This contract implements basic ERC20 functionality without external dependencies
contract SimpleERC20 {
    // State variables
    string public name;
    string public symbol;
    uint8 public decimals;
    uint256 public totalSupply;

    // Mappings
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    // Events
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    // Custom errors
    error InsufficientBalance(address account, uint256 requested, uint256 available);
    error InsufficientAllowance(address spender, uint256 requested, uint256 available);

    /// @notice Constructor to initialize the token
    /// @param _name Token name
    /// @param _symbol Token symbol
    /// @param _decimals Number of decimals
    /// @param _totalSupply Total supply of tokens
    constructor(
        string memory _name,
        string memory _symbol,
        uint8 _decimals,
        uint256 _totalSupply
    ) {
        name = _name;
        symbol = _symbol;
        decimals = _decimals;
        totalSupply = _totalSupply;
        balanceOf[msg.sender] = _totalSupply;
        emit Transfer(address(0), msg.sender, _totalSupply);
    }

    /// @notice Transfer tokens from caller to recipient
    /// @param to Recipient address
    /// @param value Amount to transfer
    /// @return success True if transfer succeeded
    function transfer(address to, uint256 value) public returns (bool success) {
        if (balanceOf[msg.sender] < value) {
            revert InsufficientBalance(msg.sender, value, balanceOf[msg.sender]);
        }
        
        balanceOf[msg.sender] -= value;
        balanceOf[to] += value;
        emit Transfer(msg.sender, to, value);
        return true;
    }

    /// @notice Approve spender to spend tokens on behalf of caller
    /// @param spender Address allowed to spend tokens
    /// @param value Amount to approve
    /// @return success True if approval succeeded
    function approve(address spender, uint256 value) public returns (bool success) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    /// @notice Transfer tokens from one address to another using allowance
    /// @param from Address to transfer from
    /// @param to Address to transfer to
    /// @param value Amount to transfer
    /// @return success True if transfer succeeded
    function transferFrom(address from, address to, uint256 value) public returns (bool success) {
        if (balanceOf[from] < value) {
            revert InsufficientBalance(from, value, balanceOf[from]);
        }
        if (allowance[from][msg.sender] < value) {
            revert InsufficientAllowance(msg.sender, value, allowance[from][msg.sender]);
        }
        
        balanceOf[from] -= value;
        balanceOf[to] += value;
        allowance[from][msg.sender] -= value;
        emit Transfer(from, to, value);
        return true;
    }

    /// @notice Increase the allowance granted to spender
    /// @param spender Address to increase allowance for
    /// @param addedValue Amount to add to allowance
    /// @return success True if increase succeeded
    function increaseAllowance(address spender, uint256 addedValue) public returns (bool success) {
        allowance[msg.sender][spender] += addedValue;
        emit Approval(msg.sender, spender, allowance[msg.sender][spender]);
        return true;
    }

    /// @notice Decrease the allowance granted to spender
    /// @param spender Address to decrease allowance for
    /// @param subtractedValue Amount to subtract from allowance
    /// @return success True if decrease succeeded
    function decreaseAllowance(address spender, uint256 subtractedValue) public returns (bool success) {
        uint256 currentAllowance = allowance[msg.sender][spender];
        if (currentAllowance < subtractedValue) {
            revert InsufficientAllowance(spender, subtractedValue, currentAllowance);
        }
        
        allowance[msg.sender][spender] = currentAllowance - subtractedValue;
        emit Approval(msg.sender, spender, allowance[msg.sender][spender]);
        return true;
    }
}
```

## Algorand Implementation

- **ASA**: Assets are created with a single transaction, specifying parameters like total supply, decimals, unit name, asset name, and role addresses (manager, reserve, freeze, clawback). No smart contract is required for standard tokens.  
- **ARC-20 (Smart Contract Token)**: For ERC-20-like logic (e.g., custom transfer rules, approvals), implement an ARC-20 compliant smart contract. This contract exposes methods such as `arc200_transfer`, `arc200_approve`, and `arc200_transferFrom`, closely matching ERC-20’s interface[ARC-200 Spec](https://dev.algorand.co/arc-standards/arc-0200/#core-token-specification).
- **Smart ASA (ARC-20)**: A smart contract controls an ASA, enforcing business logic for creation, transfer, freeze, etc. The contract exposes an ABI interface for these operations[Smart ASA Spec](https://dev.algorand.co/arc-standards/arc-0020/#specification).

Certainly! Here are code examples for the main Algorand ASA operations—**create**, **transfer**, **freeze**, and **decimals**—using AlgoKit Utils (TypeScript and Python), as found in the knowledge sources.


### 1. Create ASA

**TypeScript Example:**
```typescript
const createFungibleResult = await algorand.send.assetCreate({
  sender: randomAccountA.addr,
  total: 10_000_000n,
  decimals: 6,
  defaultFrozen: false,
  manager: randomAccountA.addr,
  reserve: randomAccountA.addr,
  freeze: randomAccountA.addr,
  clawback: randomAccountA.addr,
  unitName: 'MYA',
  assetName: 'My Asset',
})
console.log('Fungible asset created with ID:', createFungibleResult.assetId)
```
[Source](https://dev.algorand.co/concepts/assets/asset-operations/#_top)

**Python Example:**
```python
txn_result = algorand_client.send.asset_create(
    AssetCreateParams(
        sender=account_a.address,
        total=10_000_000,
        decimals=6,
        default_frozen=False,
        manager=account_a.address,
        reserve=account_a.address,
        freeze=account_a.address,
        clawback=account_a.address,
        unit_name="MYA",
        asset_name="My Asset",
    )
)
```
[Source](https://dev.algorand.co/concepts/assets/asset-operations/#creating-assets)

---

### 2. Transfer ASA

**TypeScript Example:**
```typescript
const transferResult = await algorand.send.assetTransfer({
  sender: randomAccountA.addr,
  assetId: 1234n,
  receiver: randomAccountB.addr,
  amount: 1n,
})
console.log('Asset transfer transaction ID:', transferResult.transaction.txID)
```
[Source](https://dev.algorand.co/concepts/assets/asset-operations/#transferring-assets)

**Python Example:**
```python
txn_result = algorand_client.send.asset_transfer(
    AssetTransferParams(
        sender=account_a.address,
        asset_id=1234,
        receiver=account_b.address,
        amount=1,
    )
)
```
[Source](https://dev.algorand.co/concepts/assets/asset-operations/#transferring-assets)

---

### 3. Freeze/Unfreeze ASA

**TypeScript Example:**
```typescript
const freezeResult = await algorand.send.assetFreeze({
  sender: freezeAccount.addr, // must be the freeze address
  assetId: 1234n,
  account: randomAccountB.addr,
  frozen: true,
})
console.log('Asset freeze transaction ID:', freezeResult.transaction.txID)
```
[Source](https://dev.algorand.co/concepts/assets/asset-operations/#freezing-assets)

**Python Example:**
```python
txn_result = algorand_client.send.asset_freeze(
    AssetFreezeParams(
        sender=account_a.address,
        asset_id=1234,
        account=account_b.address,
        frozen=True,
    )
)
```
[Source](https://dev.algorand.co/concepts/assets/asset-operations/#freezing-assets)

---

### 4. Decimals

Decimals are set at asset creation (see the `decimals` parameter in the creation examples above).  
Once set, decimals cannot be changed.

## Key Migration Points

- **Token Creation**:  
  - ERC20: Deploy a smart contract.
  - ASA: Send an asset creation transaction; no contract needed for basic tokens.
- **Transfer**:  
  - ERC20: Call `transfer` on the contract.
  - ASA: Send an asset transfer transaction; receiver must opt-in first.
- **Freeze**:  
  - ERC20: Not part of the standard; must be custom-coded.
  - ASA: Native freeze functionality via a designated freeze address.
- **Decimals**:  
  - ERC20: Set in the contract.
  - ASA: Set at creation, up to 19 decimals.
- **Advanced Logic**:  
  - ERC20: Custom logic in the contract.
  - Algorand: Use ARC-20 (Smart Contract Token Specification) or Smart ASA for ERC-20-like logic[ARC-200 Spec](https://dev.algorand.co/arc-standards/arc-0200/#core-token-specification).

---

## Migration Steps

**Step 1: Map Token Parameters**  
- Transfer ERC20 parameters (`totalSupply`, `decimals`, `name`, `symbol`) to ASA creation fields (`total`, `decimals`, `assetName`, `unitName`).
- For advanced logic (e.g., approvals), plan to implement an ARC-20 smart contract, which exposes similar metadata methods: `arc200_name`, `arc200_symbol`, `arc200_decimals` [ARC-200 Spec](https://dev.algorand.co/arc-standards/arc-0200/#core-token-specification).

**Step 2: Convert Token Creation**  
- Replace ERC20 contract deployment with an ASA creation transaction.
- Set all relevant fields (including role addresses for manager, reserve, freeze, clawback).
- For ARC-20, implement the `arc200_totalSupply` and related methods in the smart contract.

**Step 3: Convert Transfer Logic**  
- Replace ERC20 `transfer` and `transferFrom` with ASA asset transfer transactions.
- For ARC-20, implement `arc200_transfer` and `arc200_transferFrom` methods, ensuring they error on insufficient balance and emit `arc200_Transfer` events as required [ARC-200 Spec](https://dev.algorand.co/arc-standards/arc-0200/#core-token-specification).

**Step 4: Handle Approvals and Allowances**  
- For ASA, native approval/allowance is not present; use ARC-20 smart contract to implement `arc200_approve` and `arc200_allowance`.
- Ensure `arc200_Approval` event is emitted on approval changes.

**Step 5: Implement Freeze Logic**  
- If ERC20 has custom freeze, use ASA’s built-in freeze address and asset freeze transactions.
- For ARC-20, add custom logic if needed, or use ASA freeze features.

**Step 6: Address Opt-in Requirement**  
- Ensure all recipient accounts opt-in to the ASA before transfers can occur. This is a unique Algorand requirement and replaces the need for “approve” in some ERC20 flows [Main Differences](https://dev.algorand.co/getting-started/ethereum-to-algorand/#main-differences).

**Step 7: Test All Flows**  
- Test creation, transfer, freeze, and approval logic.
- Test error conditions (e.g., insufficient balance, not opted-in).
- Test event/log emissions for ARC-20 contracts.

## Common Patterns

- **Direct Transfers**:  
  - ERC20: `transfer` function.
  - ASA: Asset transfer transaction.
- **Approval/Allowance**:  
  - ERC20: `approve` and `transferFrom`.
  - ARC-20: Implements similar interface for smart contract tokens[ARC-200 Rationale](https://dev.algorand.co/arc-standards/arc-0200/#rationale).
- **Freeze/Clawback**:  
  - ERC20: Custom logic.
  - ASA: Native freeze and clawback roles.
- **Metadata**:  
  - ERC20: Often off-chain or in contract.
  - ASA: Metadata can be set via URL and hash at creation.

## Best Practices

- **Use ASA for Simplicity**:  
  - For standard fungible tokens, use ASA for efficiency and native support.
- **Opt-in Handling**:  
  - Always check that receivers have opted-in to the ASA before transferring.
- **Leverage Native Roles**:  
  - Use ASA’s built-in freeze, clawback, and manager roles for asset control.
- **For Custom Logic, Use ARC-20**:  
  - If ERC20 contract has custom business logic, implement an ARC-20 smart contract or Smart ASA on Algorand for similar functionality.
- **Test Minimum Balance**:  
  - Ensure accounts maintain minimum balance after opting in to ASAs.
- **Understand Incompatibilities**:  
  - ARC-20 tokens are not backward compatible with ASA-based tokens; applications must handle both if supporting both standards[Backwards Compatibility](https://dev.algorand.co/arc-standards/arc-0200/#backwards-compatibility).
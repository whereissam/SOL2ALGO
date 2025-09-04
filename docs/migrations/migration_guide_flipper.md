# Flipper Implementation: Solidity vs ink!

## Overview
A simple boolean state contract that can be flipped between true and false. This example demonstrates basic state management, events, access control, and user-specific data in both blockchain platforms.

## Solidity Implementation

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title Flipper
/// @notice A simple boolean toggle contract similar to ink! flipper example
/// @dev Demonstrates basic boolean state management and user-specific toggles
contract Flipper {
    // State variables
    bool public value;
    address public owner;
    mapping(address => bool) public userValues;
    mapping(address => uint256) public flipCounts;
    uint256 public totalFlips;

    // Events
    event Flipped(address indexed user, bool newValue);
    event GlobalFlipped(address indexed user, bool newValue);
    event OwnerChanged(address indexed oldOwner, address indexed newOwner);

    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }

    /// @notice Constructor sets initial value and owner
    /// @param _initialValue Initial boolean value
    constructor(bool _initialValue) {
        value = _initialValue;
        owner = msg.sender;
        userValues[msg.sender] = _initialValue;
        emit GlobalFlipped(msg.sender, _initialValue);
    }

    /// @notice Flip the global boolean value
    function flip() public {
        value = !value;
        flipCounts[msg.sender]++;
        totalFlips++;
        emit GlobalFlipped(msg.sender, value);
    }

    /// @notice Flip the user's personal boolean value
    function flipPersonal() public {
        userValues[msg.sender] = !userValues[msg.sender];
        flipCounts[msg.sender]++;
        totalFlips++;
        emit Flipped(msg.sender, userValues[msg.sender]);
    }

    /// @notice Get the current global value
    /// @return The current boolean value
    function getValue() public view returns (bool) {
        return value;
    }

    /// @notice Get a user's personal value
    /// @param user The user address
    /// @return The user's boolean value
    function getUserValue(address user) public view returns (bool) {
        return userValues[user];
    }

    /// @notice Get how many times a user has flipped
    /// @param user The user address
    /// @return The number of flips by the user
    function getUserFlipCount(address user) public view returns (uint256) {
        return flipCounts[user];
    }

    /// @notice Get the total number of flips by all users
    /// @return The total number of flips
    function getTotalFlips() public view returns (uint256) {
        return totalFlips;
    }

    /// @notice Set the global value directly (owner only)
    /// @param newValue The new boolean value
    function setValue(bool newValue) public onlyOwner {
        value = newValue;
        emit GlobalFlipped(msg.sender, newValue);
    }

    /// @notice Transfer ownership to a new address
    /// @param newOwner The address of the new owner
    function transferOwnership(address newOwner) public onlyOwner {
        require(newOwner != address(0), "New owner cannot be zero address");
        address oldOwner = owner;
        owner = newOwner;
        emit OwnerChanged(oldOwner, newOwner);
    }
}
```

## Algorand Implementation (TEALScript)

```typescript
import {
  Contract,
  Txn,
  Assert,
  log,
  BoxMap,
  GlobalStateKey,
} from '@algorandfoundation/tealscript';

export class Flipper extends Contract {
  // Global state
  value = GlobalStateKey<boolean>();
  owner = GlobalStateKey<bytes>();
  totalFlips = GlobalStateKey<uint64>();

  // Box storage for user-specific data
  userValues = BoxMap<bytes, boolean>();
  flipCounts = BoxMap<bytes, uint64>();

  /**
   * Initialize the flipper contract
   */
  createApplication(initialValue: boolean): void {
    this.value.value = initialValue;
    this.owner.value = Txn.sender;
    this.totalFlips.value = 0;

    // Set initial user value for deployer
    this.userValues(Txn.sender).value = initialValue;
    log('GlobalFlipped', Txn.sender, initialValue);
  }

  /**
   * Flip the global boolean value
   */
  flip(): void {
    const newValue = !this.value.value;
    this.value.value = newValue;

    // Update flip count for user
    const userFlips = this.flipCounts(Txn.sender).exists
      ? this.flipCounts(Txn.sender).value
      : 0;
    this.flipCounts(Txn.sender).value = userFlips + 1;

    // Update total flips
    this.totalFlips.value = this.totalFlips.value + 1;

    log('GlobalFlipped', Txn.sender, newValue);
  }

  /**
   * Flip the user's personal boolean value
   */
  flipPersonal(): void {
    const currentUserValue = this.userValues(Txn.sender).exists
      ? this.userValues(Txn.sender).value
      : false;
    const newUserValue = !currentUserValue;
    this.userValues(Txn.sender).value = newUserValue;

    // Update flip count for user
    const userFlips = this.flipCounts(Txn.sender).exists
      ? this.flipCounts(Txn.sender).value
      : 0;
    this.flipCounts(Txn.sender).value = userFlips + 1;

    // Update total flips
    this.totalFlips.value = this.totalFlips.value + 1;

    log('Flipped', Txn.sender, newUserValue);
  }

  /**
   * Get the current global value
   */
  getValue(): boolean {
    return this.value.value;
  }

  /**
   * Get a user's personal value
   */
  getUserValue(user: bytes): boolean {
    return this.userValues(user).exists ? this.userValues(user).value : false;
  }

  /**
   * Get how many times a user has flipped
   */
  getUserFlipCount(user: bytes): uint64 {
    return this.flipCounts(user).exists ? this.flipCounts(user).value : 0;
  }

  /**
   * Get the total number of flips by all users
   */
  getTotalFlips(): uint64 {
    return this.totalFlips.value;
  }

  /**
   * Set the global value directly (owner only)
   */
  setValue(newValue: boolean): void {
    Assert(Txn.sender === this.owner.value);
    this.value.value = newValue;
    log('GlobalFlipped', Txn.sender, newValue);
  }

  /**
   * Set a user's personal value directly (owner only)
   */
  setUserValue(user: bytes, newValue: boolean): void {
    Assert(Txn.sender === this.owner.value);
    Assert(user.length === 32);

    this.userValues(user).value = newValue;
    log('Flipped', user, newValue);
  }

  /**
   * Reset global value to false (owner only)
   */
  resetGlobal(): void {
    Assert(Txn.sender === this.owner.value);
    this.value.value = false;
    log('GlobalFlipped', Txn.sender, false);
  }

  /**
   * Transfer ownership to a new address
   */
  transferOwnership(newOwner: bytes): void {
    Assert(Txn.sender === this.owner.value);
    Assert(newOwner.length === 32);

    const oldOwner = this.owner.value;
    this.owner.value = newOwner;

    log('OwnerChanged', oldOwner, newOwner);
  }

  /**
   * Check if an address is the owner
   */
  isOwner(account: bytes): boolean {
    return account === this.owner.value;
  }

  /**
   * Batch flip for multiple users (owner only)
   */
  batchFlip(users: bytes[]): void {
    Assert(Txn.sender === this.owner.value);

    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      Assert(user.length === 32);

      const currentValue = this.userValues(user).exists
        ? this.userValues(user).value
        : false;
      const newValue = !currentValue;

      this.userValues(user).value = newValue;

      // Update flip count
      const userFlips = this.flipCounts(user).exists
        ? this.flipCounts(user).value
        : 0;
      this.flipCounts(user).value = userFlips + 1;

      // Update total flips
      this.totalFlips.value = this.totalFlips.value + 1;

      log('Flipped', user, newValue);
    }
  }

  /**
   * Get the contract owner
   */
  getOwner(): bytes {
    return this.owner.value;
  }
}
```

## Migration Notes: Solidity Flipper to Algorand Flipper

### Key Differences:

1. **Storage Structure**:  
   - Solidity: Separate state variables (`bool value`, `address owner`, mappings)
   - Algorand: `GlobalStateKey` for global fields and `BoxMap` for user-specific data

2. **Initialization Pattern**:  
   - Solidity: `constructor(bool _initialValue)` function
   - Algorand: `createApplication(initialValue: boolean)` method for contract deployment

3. **Function Access**:  
   - Solidity: `public`, `view`, `pure` modifiers
   - Algorand: All contract methods are public; read-only views do not modify state

4. **Access Control**:  
   - Solidity: `modifier onlyOwner` with `require(msg.sender == owner)`
   - Algorand: `Assert(Txn.sender === this.owner.value)` for permission checks

5. **Events**:  
   - Solidity: `event` declarations and `emit` statements
   - Algorand: `log()` calls in TEALScript for event emission

6. **Error Handling**:  
   - Solidity: `require()` with revert messages
   - Algorand: `Assert()` statements causing transaction failure on false

### Migration Steps:

1. Map Solidity state variables to `GlobalStateKey` and `BoxMap`
2. Replace constructor logic with `createApplication` method
3. Implement TEALScript methods for contract actions (`flip`, `flipPersonal`)
4. Use `Assert()` for guards and permission checks
5. Emit logs via `log()` for event-like behavior
6. Handle default values for `BoxMap` entries with `.exists` checks

## Common Patterns

### Safe Default Handling
```typescript
// Retrieve user value or default to false
const userValue = this.userValues(user).exists
  ? this.userValues(user).value
  : false;
```

### Access Control Pattern
```typescript
Assert(Txn.sender === this.owner.value); // Only owner can proceed
```

### Event Logging
```typescript
log('GlobalFlipped', Txn.sender, newValue);
```

## Best Practices

1. **Type Safety**: Validate byte array lengths (e.g., `Assert(user.length === 32)`)
2. **State Efficiency**: Use `GlobalStateKey` for fixed-size globals and `BoxMap` for dynamic user data
3. **Error Handling**: Leverage `Assert()` to catch invalid states early
4. **Logging**: Standardize log formats for easier off-chain parsing

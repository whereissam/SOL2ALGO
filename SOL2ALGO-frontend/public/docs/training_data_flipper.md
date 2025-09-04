# Flipper Implementation: Solidity vs Algorand - Training Data

## Overview
A simple boolean toggle contract that demonstrates basic state management and user interactions. The Solidity version includes advanced features like ownership, per-user values, and batch operations, while the Algorand version uses TEALScript for efficient state management and transaction handling.

## Solidity Implementation

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title Flipper
/// @notice A simple boolean toggle contract similar to Algo! flipper example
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

    /// @notice Set a user's personal value directly (owner only)
    /// @param user The user address
    /// @param newValue The new boolean value
    function setUserValue(address user, bool newValue) public onlyOwner {
        userValues[user] = newValue;
        emit Flipped(user, newValue);
    }

    /// @notice Reset all user values to false (owner only)
    function resetAll() public onlyOwner {
        // Note: This is a simplified reset. In a real implementation,
        // you'd need to track users to reset their values properly.
        value = false;
        emit GlobalFlipped(msg.sender, false);
    }

    /// @notice Transfer ownership to a new address
    /// @param newOwner The address of the new owner
    function transferOwnership(address newOwner) public onlyOwner {
        require(newOwner != address(0), "New owner cannot be zero address");
        address oldOwner = owner;
        owner = newOwner;
        emit OwnerChanged(oldOwner, newOwner);
    }

    /// @notice Check if an address is the owner
    /// @param account The address to check
    /// @return True if the address is the owner
    function isOwner(address account) public view returns (bool) {
        return account == owner;
    }

    /// @notice Batch flip for multiple users (owner only)
    /// @param users Array of user addresses
    function batchFlip(address[] memory users) public onlyOwner {
        for (uint256 i = 0; i < users.length; i++) {
            userValues[users[i]] = !userValues[users[i]];
            flipCounts[users[i]]++;
            totalFlips++;
            emit Flipped(users[i], userValues[users[i]]);
        }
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
   - Solidity: Multiple state variables (`bool public value`, `address public owner`, mappings)
   - Algorand: `GlobalStateKey` for global values and `BoxMap` for user-specific data

2. **Initialization Pattern**:
   - Solidity: `constructor(bool _initialValue)` function
   - Algorand: `createApplication(initialValue: boolean)` method for contract deployment

3. **Function Access**:
   - Solidity: `public`, `view`, `pure` modifiers
   - Algorand: All methods are public by default, read operations don't modify state

4. **Access Control**:
   - Solidity: `modifier onlyOwner()` and `require()` statements
   - Algorand: `Assert()` statements for validation and permission checking

5. **Events**:
   - Solidity: `event` declarations and `emit` statements
   - Algorand: `log()` function calls for event emission

6. **Error Handling**:
   - Solidity: `require()` statements with revert messages
   - Algorand: `Assert()` statements that cause transaction failure if false

### Migration Steps:

1. **Convert Storage Structure**:
   ```solidity
   // Solidity
   bool public value;
   address public owner;
   mapping(address => bool) public userValues;
   ```
   
   ```typescript
   // Algorand TEALScript
   value = GlobalStateKey<boolean>();
   owner = GlobalStateKey<bytes>();
   userValues = BoxMap<bytes, boolean>();
   ```

2. **Convert Constructor**:
   ```solidity
   // Solidity
   constructor(bool _initialValue) {
       value = _initialValue;
       owner = msg.sender;
   }
   ```
   
   ```typescript
   // Algorand TEALScript
   createApplication(initialValue: boolean): void {
     this.value.value = initialValue;
     this.owner.value = Txn.sender;
     this.userValues(Txn.sender).value = initialValue;
   }
   ```

3. **Convert Functions**:
   ```solidity
   // Solidity
   function flip() public {
       value = !value;
   }
   
   function getValue() public view returns (bool) {
       return value;
   }
   ```
   
   ```typescript
   // Algorand TEALScript
   flip(): void {
     const newValue = !this.value.value;
     this.value.value = newValue;
     log('GlobalFlipped', Txn.sender, newValue);
   }
   
   getValue(): boolean {
     return this.value.value;
   }
   ```

4. **Convert Modifiers to Error Handling**:
   ```solidity
   // Solidity
   modifier onlyOwner() {
       require(msg.sender == owner, "Only owner can call this function");
       _;
   }
   
   function setValue(bool newValue) public onlyOwner {
       value = newValue;
   }
   ```
   
   ```typescript
   // Algorand TEALScript
   setValue(newValue: boolean): void {
     Assert(Txn.sender === this.owner.value);
     this.value.value = newValue;
     log('GlobalFlipped', Txn.sender, newValue);
   }
   ```

5. **Convert Events**:
   ```solidity
   // Solidity
   event Flipped(address indexed user, bool newValue);
   
   emit Flipped(msg.sender, value);
   ```
   
   ```typescript
   // Algorand TEALScript
   log('Flipped', Txn.sender, newValue);
   ```

### Common Patterns:

- **Solidity**: `msg.sender` → **Algorand**: `Txn.sender`
- **Solidity**: `require(condition, "message")` → **Algorand**: `Assert(condition)`
- **Solidity**: `public` functions → **Algorand**: All methods are public by default
- **Solidity**: `view` functions → **Algorand**: Read-only methods (no state modification)
- **Solidity**: `mapping(address => type)` → **Algorand**: `BoxMap<bytes, type>` or `GlobalStateKey<type>`
- **Solidity**: `address` → **Algorand**: `bytes` (32-byte account addresses)
- **Solidity**: `emit Event(...)` → **Algorand**: `log('EventName', ...args)`
- **Solidity**: `block.timestamp` → **Algorand**: `Global.latestTimestamp`
- **Solidity**: `msg.value` → **Algorand**: Transaction verification with `PayTxn`

## Usage Examples

### Solidity Usage:
```solidity
// Deploy contract
Flipper flipper = new Flipper(false);

// Basic interactions
flipper.flip();
bool currentValue = flipper.getValue();

// Owner-only operations
flipper.setValue(true);
flipper.transferOwnership(newOwner);

// User-specific operations
flipper.flipPersonal();
bool userValue = flipper.getUserValue(user);
```

### Algorand Usage:
```typescript
// Deploy contract
import { AlgorandClient } from '@algorandfoundation/algokit-utils';

// Initialize client and deploy
const algorand = AlgorandClient.testNet();
const deployer = algorand.account.fromMnemonic("your mnemonic here");

// Deploy the flipper contract
const appClient = algorand.client.appClient({
  app: new Flipper(),
  sender: deployer,
});

const { appId, appAddress } = await appClient.create({
  args: { initialValue: false }
});

// Basic interactions
await appClient.call('flip', {});
const currentValue = await appClient.call('getValue', {});

// Owner-only operations
await appClient.call('setValue', { args: { newValue: true } });
await appClient.call('transferOwnership', { args: { newOwner: newOwnerAddress } });

// User-specific operations
await appClient.call('flipPersonal', {});
const userValue = await appClient.call('getUserValue', { args: { user: userAddress } });

// Batch operations
const userAddresses = [addr1, addr2, addr3];
await appClient.call('batchFlip', { args: { users: userAddresses } });
```

### Testing Algorand Contracts:
```typescript
// TEALScript testing
import { describe, test, expect, beforeAll } from '@jest/globals';
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing';

describe('Flipper Contract Tests', () => {
  const fixture = algorandFixture();
  let appClient: ApplicationClient;
  
  beforeAll(async () => {
    await fixture.beforeEach();
    const { algorand, testAccount } = fixture.context;
    
    appClient = algorand.client.appClient({
      app: new Flipper(),
      sender: testAccount,
    });
    
    await appClient.create({ args: { initialValue: false } });
  });

  test('should flip global value', async () => {
    // Get initial value
    const initialValue = await appClient.call('getValue', {});
    expect(initialValue.return?.valueOf()).toBe(false);
    
    // Flip value
    await appClient.call('flip', {});
    
    // Check flipped value
    const flippedValue = await appClient.call('getValue', {});
    expect(flippedValue.return?.valueOf()).toBe(true);
  });

  test('should track flip counts', async () => {
    const { testAccount } = fixture.context;
    
    // Initial flip count should be 0
    const initialCount = await appClient.call('getUserFlipCount', {
      args: { user: testAccount.addr }
    });
    expect(initialCount.return?.valueOf()).toBe(0n);
    
    // Flip and check count increased
    await appClient.call('flip', {});
    
    const newCount = await appClient.call('getUserFlipCount', {
      args: { user: testAccount.addr }
    });
    expect(newCount.return?.valueOf()).toBe(1n);
  });

  test('should handle personal flips', async () => {
    const { testAccount } = fixture.context;
    
    // Flip personal value
    await appClient.call('flipPersonal', {});
    
    // Check personal value
    const personalValue = await appClient.call('getUserValue', {
      args: { user: testAccount.addr }
    });
    expect(personalValue.return?.valueOf()).toBe(true);
  });

  test('should enforce owner-only functions', async () => {
    const { algorand } = fixture.context;
    const nonOwner = algorand.account.random();
    
    const nonOwnerClient = algorand.client.appClient({
      app: new Flipper(),
      sender: nonOwner,
    });
    
    // Should fail - non-owner trying to set value
    await expect(
      nonOwnerClient.call('setValue', { args: { newValue: true } })
    ).rejects.toThrow();
  });
});
```

## Key Takeaways

1. **Simplicity**: TEALScript promotes simpler, more focused contracts with TypeScript-like syntax and explicit error handling
2. **Efficiency**: Algorand contracts benefit from efficient execution and lower transaction costs compared to Ethereum
3. **Testing**: TEALScript provides comprehensive testing with AlgoKit utilities and Jest integration
4. **Storage**: Box storage provides efficient key-value storage for user-specific data while global state handles contract-wide values
5. **Scalability**: Algorand's consensus mechanism enables fast finality and high transaction throughput

## Common Questions

**Q: How do I migrate from Solidity to Algorand?**
A: Follow the migration steps above, focusing on storage layout with GlobalStateKey and BoxMap, constructor patterns with createApplication, function access control with Assert statements, and event handling with log functions. Start with simple contracts like Flipper before moving to complex ones.

**Q: Are there any performance differences?**
A: Algorand contracts are generally more cost-efficient due to lower transaction fees and faster finality. The AVM (Algorand Virtual Machine) provides consistent performance and the network can process thousands of transactions per second.

**Q: How do I handle ownership in TEALScript?**
A: Implement ownership patterns explicitly using GlobalStateKey for storing the owner address and Assert statements for access control. TEALScript's type system helps prevent common ownership vulnerabilities.

**Q: Can I use existing Solidity libraries in TEALScript?**
A: No, you need to implement equivalent functionality in TEALScript. However, this often results in more efficient code due to Algorand's optimized execution environment and storage model.

**Q: How do I test TEALScript contracts?**
A: Use AlgoKit testing utilities with Jest for comprehensive testing. The framework provides tools for deploying contracts to local networks, simulating transactions, and testing contract interactions with multiple accounts.

**Q: What are the main storage differences?**
A: Algorand uses GlobalStateKey for contract-wide data (limited to 64 keys) and BoxMap for dynamic user data. This is more explicit than Solidity's mappings and provides better gas optimization for large datasets.

**Q: How do transaction costs compare?**
A: Algorand transaction costs are significantly lower than Ethereum, with flat fees regardless of computation complexity. Box storage has predictable costs, making it easier to estimate total contract expenses.
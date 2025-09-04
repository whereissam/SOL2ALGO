# Incrementer Implementation: Solidity vs Algorand - Training Data

## Overview
A simple counter contract that demonstrates arithmetic operations and overflow protection. The Solidity version includes advanced features like ownership, per-user values, and batch operations, while the Algorand version uses TEALScript for efficient arithmetic operations and state management.

## Solidity Implementation

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title Incrementer
/// @notice A simple incrementing counter contract similar to Algo! incrementer example
/// @dev Demonstrates basic arithmetic operations and overflow protection
contract Incrementer {
    // State variables
    int32 public value;
    address public owner;
    mapping(address => int32) public userValues;
    mapping(address => uint256) public incrementCounts;
    uint256 public totalIncrements;

    // Events
    event ValueIncremented(address indexed user, int32 oldValue, int32 newValue, int32 by);
    event UserValueIncremented(address indexed user, int32 oldValue, int32 newValue, int32 by);
    event ValueSet(address indexed user, int32 newValue);
    event OwnerChanged(address indexed oldOwner, address indexed newOwner);

    // Custom errors
    error Overflow();
    error Underflow();
    error NotOwner();

    // Modifiers
    modifier onlyOwner() {
        if (msg.sender != owner) {
            revert NotOwner();
        }
        _;
    }

    /// @notice Constructor sets initial value and owner
    /// @param _initialValue Initial integer value
    constructor(int32 _initialValue) {
        value = _initialValue;
        owner = msg.sender;
        userValues[msg.sender] = _initialValue;
        emit ValueSet(msg.sender, _initialValue);
    }

    /// @notice Increment the global value by a given amount
    /// @param by The amount to increment by (can be negative)
    function inc(int32 by) public {
        int32 oldValue = value;
        
        // Check for overflow/underflow
        if (by > 0 && oldValue > type(int32).max - by) {
            revert Overflow();
        }
        if (by < 0 && oldValue < type(int32).min - by) {
            revert Underflow();
        }
        
        value = oldValue + by;
        incrementCounts[msg.sender]++;
        totalIncrements++;
        
        emit ValueIncremented(msg.sender, oldValue, value, by);
    }

    /// @notice Increment the user's personal value by a given amount
    /// @param by The amount to increment by (can be negative)
    function incPersonal(int32 by) public {
        int32 oldValue = userValues[msg.sender];
        
        // Check for overflow/underflow
        if (by > 0 && oldValue > type(int32).max - by) {
            revert Overflow();
        }
        if (by < 0 && oldValue < type(int32).min - by) {
            revert Underflow();
        }
        
        userValues[msg.sender] = oldValue + by;
        incrementCounts[msg.sender]++;
        totalIncrements++;
        
        emit UserValueIncremented(msg.sender, oldValue, userValues[msg.sender], by);
    }

    /// @notice Get the current global value
    /// @return The current integer value
    function get() public view returns (int32) {
        return value;
    }

    /// @notice Get a user's personal value
    /// @param user The user address
    /// @return The user's integer value
    function getUserValue(address user) public view returns (int32) {
        return userValues[user];
    }

    /// @notice Get how many times a user has incremented
    /// @param user The user address
    /// @return The number of increments by the user
    function getUserIncrementCount(address user) public view returns (uint256) {
        return incrementCounts[user];
    }

    /// @notice Get the total number of increments by all users
    /// @return The total number of increments
    function getTotalIncrements() public view returns (uint256) {
        return totalIncrements;
    }

    /// @notice Set the global value directly (owner only)
    /// @param newValue The new integer value
    function setValue(int32 newValue) public onlyOwner {
        value = newValue;
        emit ValueSet(msg.sender, newValue);
    }

    /// @notice Set a user's personal value directly (owner only)
    /// @param user The user address
    /// @param newValue The new integer value
    function setUserValue(address user, int32 newValue) public onlyOwner {
        userValues[user] = newValue;
        emit ValueSet(user, newValue);
    }

    /// @notice Reset the global value to zero (owner only)
    function reset() public onlyOwner {
        value = 0;
        emit ValueSet(msg.sender, 0);
    }

    /// @notice Reset all user values to zero (owner only)
    function resetAll() public onlyOwner {
        // Note: This is a simplified reset. In a real implementation,
        // you'd need to track users to reset their values properly.
        value = 0;
        emit ValueSet(msg.sender, 0);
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

    /// @notice Batch increment for multiple users (owner only)
    /// @param users Array of user addresses
    /// @param amounts Array of amounts to increment by
    function batchIncrement(address[] memory users, int32[] memory amounts) public onlyOwner {
        require(users.length == amounts.length, "Arrays length mismatch");
        
        for (uint256 i = 0; i < users.length; i++) {
            int32 oldValue = userValues[users[i]];
            int32 by = amounts[i];
            
            // Check for overflow/underflow
            if (by > 0 && oldValue > type(int32).max - by) {
                revert Overflow();
            }
            if (by < 0 && oldValue < type(int32).min - by) {
                revert Underflow();
            }
            
            userValues[users[i]] = oldValue + by;
            incrementCounts[users[i]]++;
            totalIncrements++;
            
            emit UserValueIncremented(users[i], oldValue, userValues[users[i]], by);
        }
    }

    /// @notice Safely increment with bounds checking
    /// @param by The amount to increment by
    /// @param minValue The minimum allowed value
    /// @param maxValue The maximum allowed value
    function safeInc(int32 by, int32 minValue, int32 maxValue) public {
        int32 oldValue = value;
        int32 newValue = oldValue + by;
        
        // Check bounds
        require(newValue >= minValue && newValue <= maxValue, "Value out of bounds");
        
        // Check for overflow/underflow
        if (by > 0 && oldValue > type(int32).max - by) {
            revert Overflow();
        }
        if (by < 0 && oldValue < type(int32).min - by) {
            revert Underflow();
        }
        
        value = newValue;
        incrementCounts[msg.sender]++;
        totalIncrements++;
        
        emit ValueIncremented(msg.sender, oldValue, value, by);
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

const MAX_INT32 = 2147483647;
const MIN_INT32 = -2147483648;

export class Incrementer extends Contract {
  // Global state
  value = GlobalStateKey<int64>();
  owner = GlobalStateKey<bytes>();
  totalIncrements = GlobalStateKey<uint64>();
  
  // Box storage for user-specific data
  userValues = BoxMap<bytes, int64>();
  incrementCounts = BoxMap<bytes, uint64>();

  /**
   * Initialize the incrementer contract
   */
  createApplication(initialValue: int64): void {
    Assert(initialValue >= MIN_INT32 && initialValue <= MAX_INT32);
    
    this.value.value = initialValue;
    this.owner.value = Txn.sender;
    this.totalIncrements.value = 0;
    
    // Set initial user value for deployer
    this.userValues(Txn.sender).value = initialValue;
    
    log('ValueSet', Txn.sender, initialValue);
  }

  /**
   * Increment the global value by a given amount
   */
  inc(by: int64): void {
    Assert(by >= MIN_INT32 && by <= MAX_INT32);
    
    const oldValue = this.value.value;
    const newValue = oldValue + by;
    
    // Check for overflow/underflow
    Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
    
    this.value.value = newValue;
    
    // Update increment count for user
    const userCount = this.incrementCounts(Txn.sender).exists 
      ? this.incrementCounts(Txn.sender).value 
      : 0;
    this.incrementCounts(Txn.sender).value = userCount + 1;
    
    // Update total increments
    this.totalIncrements.value = this.totalIncrements.value + 1;
    
    log('ValueIncremented', Txn.sender, oldValue, newValue, by);
  }

  /**
   * Increment the user's personal value by a given amount
   */
  incPersonal(by: int64): void {
    Assert(by >= MIN_INT32 && by <= MAX_INT32);
    
    const oldValue = this.userValues(Txn.sender).exists 
      ? this.userValues(Txn.sender).value 
      : 0;
    const newValue = oldValue + by;
    
    // Check for overflow/underflow
    Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
    
    this.userValues(Txn.sender).value = newValue;
    
    // Update increment count for user
    const userCount = this.incrementCounts(Txn.sender).exists 
      ? this.incrementCounts(Txn.sender).value 
      : 0;
    this.incrementCounts(Txn.sender).value = userCount + 1;
    
    // Update total increments
    this.totalIncrements.value = this.totalIncrements.value + 1;
    
    log('UserValueIncremented', Txn.sender, oldValue, newValue, by);
  }

  /**
   * Get the current global value
   */
  get(): int64 {
    return this.value.value;
  }

  /**
   * Get a user's personal value
   */
  getUserValue(user: bytes): int64 {
    return this.userValues(user).exists ? this.userValues(user).value : 0;
  }

  /**
   * Get how many times a user has incremented
   */
  getUserIncrementCount(user: bytes): uint64 {
    return this.incrementCounts(user).exists ? this.incrementCounts(user).value : 0;
  }

  /**
   * Get the total number of increments by all users
   */
  getTotalIncrements(): uint64 {
    return this.totalIncrements.value;
  }

  /**
   * Set the global value directly (owner only)
   */
  setValue(newValue: int64): void {
    Assert(Txn.sender === this.owner.value);
    Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
    
    this.value.value = newValue;
    log('ValueSet', Txn.sender, newValue);
  }

  /**
   * Set a user's personal value directly (owner only)
   */
  setUserValue(user: bytes, newValue: int64): void {
    Assert(Txn.sender === this.owner.value);
    Assert(user.length === 32);
    Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
    
    this.userValues(user).value = newValue;
    log('ValueSet', user, newValue);
  }

  /**
   * Reset the global value to zero (owner only)
   */
  reset(): void {
    Assert(Txn.sender === this.owner.value);
    
    this.value.value = 0;
    log('ValueSet', Txn.sender, 0);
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
   * Batch increment for multiple users (owner only)
   */
  batchIncrement(users: bytes[], amounts: int64[]): void {
    Assert(Txn.sender === this.owner.value);
    Assert(users.length === amounts.length);
    Assert(users.length > 0);
    
    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      const by = amounts[i];
      
      Assert(user.length === 32);
      Assert(by >= MIN_INT32 && by <= MAX_INT32);
      
      const oldValue = this.userValues(user).exists 
        ? this.userValues(user).value 
        : 0;
      const newValue = oldValue + by;
      
      // Check for overflow/underflow
      Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
      
      this.userValues(user).value = newValue;
      
      // Update increment count
      const userCount = this.incrementCounts(user).exists 
        ? this.incrementCounts(user).value 
        : 0;
      this.incrementCounts(user).value = userCount + 1;
      
      // Update total increments
      this.totalIncrements.value = this.totalIncrements.value + 1;
      
      log('UserValueIncremented', user, oldValue, newValue, by);
    }
  }

  /**
   * Safely increment with bounds checking
   */
  safeInc(by: int64, minValue: int64, maxValue: int64): void {
    Assert(by >= MIN_INT32 && by <= MAX_INT32);
    Assert(minValue >= MIN_INT32 && minValue <= MAX_INT32);
    Assert(maxValue >= MIN_INT32 && maxValue <= MAX_INT32);
    Assert(minValue <= maxValue);
    
    const oldValue = this.value.value;
    const newValue = oldValue + by;
    
    // Check bounds
    Assert(newValue >= minValue && newValue <= maxValue);
    
    // Check for overflow/underflow
    Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
    
    this.value.value = newValue;
    
    // Update increment count for user
    const userCount = this.incrementCounts(Txn.sender).exists 
      ? this.incrementCounts(Txn.sender).value 
      : 0;
    this.incrementCounts(Txn.sender).value = userCount + 1;
    
    // Update total increments
    this.totalIncrements.value = this.totalIncrements.value + 1;
    
    log('ValueIncremented', Txn.sender, oldValue, newValue, by);
  }

  /**
   * Get the contract owner
   */
  getOwner(): bytes {
    return this.owner.value;
  }
}
```

## Migration Notes: Solidity Incrementer to Algorand Incrementer

### Key Differences:

1. **Overflow Protection**: 
   - Solidity: Manual overflow/underflow checks with custom errors
   - Algorand: Explicit bounds checking with `Assert` statements and constants

2. **Integer Types**:
   - Solidity: `int32` with explicit type declaration
   - Algorand: `int64` (Algorand's native signed integer type)

3. **Error Handling**:
   - Solidity: Custom errors (`error Overflow()`) with `revert`
   - Algorand: Transaction failure with `Assert(false)` when conditions are not met

4. **Initialization Pattern**:
   - Solidity: Constructor with parameters
   - Algorand: `createApplication` method for contract deployment

5. **Access Control**:
   - Solidity: `modifier onlyOwner()` for access control
   - Algorand: Direct `Assert` statements for permission checking

6. **State Management**:
   - Solidity: Multiple state variables with mappings
   - Algorand: `GlobalStateKey` for contract-wide values and `BoxMap` for user data

### Migration Steps:

1. **Convert Storage Structure**:
   ```solidity
   // Solidity
   int32 public value;
   address public owner;
   mapping(address => int32) public userValues;
   mapping(address => uint256) public incrementCounts;
   uint256 public totalIncrements;
   ```
   
   ```typescript
   // Algorand TEALScript
   value = GlobalStateKey<int64>();
   owner = GlobalStateKey<bytes>();
   totalIncrements = GlobalStateKey<uint64>();
   userValues = BoxMap<bytes, int64>();
   incrementCounts = BoxMap<bytes, uint64>();
   ```

2. **Convert Constructor**:
   ```solidity
   // Solidity
   constructor(int32 _initialValue) {
       value = _initialValue;
       owner = msg.sender;
       userValues[msg.sender] = _initialValue;
       emit ValueSet(msg.sender, _initialValue);
   }
   ```
   
   ```typescript
   // Algorand TEALScript
   createApplication(initialValue: int64): void {
     Assert(initialValue >= MIN_INT32 && initialValue <= MAX_INT32);
     this.value.value = initialValue;
     this.owner.value = Txn.sender;
     this.totalIncrements.value = 0;
     this.userValues(Txn.sender).value = initialValue;
   }
   ```

3. **Convert Overflow Protection**:
   ```solidity
   // Solidity
   function inc(int32 by) public {
       int32 oldValue = value;
       
       // Check for overflow/underflow
       if (by > 0 && oldValue > type(int32).max - by) {
           revert Overflow();
       }
       if (by < 0 && oldValue < type(int32).min - by) {
           revert Underflow();
       }
       
       value = oldValue + by;
   }
   ```
   
   ```typescript
   // Algorand TEALScript
   const MAX_INT32 = 2147483647;
   const MIN_INT32 = -2147483648;
   
   inc(by: int64): void {
     Assert(by >= MIN_INT32 && by <= MAX_INT32);
     
     const oldValue = this.value.value;
     const newValue = oldValue + by;
     
     // Check for overflow/underflow
     Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
     
     this.value.value = newValue;
     log('ValueIncremented', Txn.sender, oldValue, newValue, by);
   }
   ```

4. **Convert Access Control**:
   ```solidity
   // Solidity
   modifier onlyOwner() {
       if (msg.sender != owner) {
           revert NotOwner();
       }
       _;
   }
   
   function setValue(int32 newValue) public onlyOwner {
       value = newValue;
   }
   ```
   
   ```typescript
   // Algorand TEALScript
   setValue(newValue: int64): void {
     Assert(Txn.sender === this.owner.value);
     Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
     
     this.value.value = newValue;
     log('ValueSet', Txn.sender, newValue);
   }
   ```

5. **Convert Events**:
   ```solidity
   // Solidity
   event ValueIncremented(address indexed user, int32 oldValue, int32 newValue, int32 by);
   
   emit ValueIncremented(msg.sender, oldValue, value, by);
   ```
   
   ```typescript
   // Algorand TEALScript
   log('ValueIncremented', Txn.sender, oldValue, newValue, by);
   ```

6. **Convert Batch Operations**:
   ```solidity
   // Solidity
   function batchIncrement(address[] memory users, int32[] memory amounts) public onlyOwner {
       require(users.length == amounts.length, "Arrays length mismatch");
       
       for (uint256 i = 0; i < users.length; i++) {
           // Process each user
       }
   }
   ```
   
   ```typescript
   // Algorand TEALScript
   batchIncrement(users: bytes[], amounts: int64[]): void {
     Assert(Txn.sender === this.owner.value);
     Assert(users.length === amounts.length);
     Assert(users.length > 0);
     
     for (let i = 0; i < users.length; i++) {
       const user = users[i];
       const by = amounts[i];
       
       // Validate and process each user
       Assert(user.length === 32);
       Assert(by >= MIN_INT32 && by <= MAX_INT32);
       
       const oldValue = this.userValues(user).exists 
         ? this.userValues(user).value 
         : 0;
       const newValue = oldValue + by;
       
       Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
       this.userValues(user).value = newValue;
     }
   }
   ```

### Common Patterns:

- **Solidity**: `int32 public value` → **Algorand**: `value = GlobalStateKey<int64>()`
- **Solidity**: `require(condition, "message")` → **Algorand**: `Assert(condition)`
- **Solidity**: `type(int32).max` → **Algorand**: `const MAX_INT32 = 2147483647`
- **Solidity**: `revert CustomError()` → **Algorand**: `Assert(false)` (transaction fails)
- **Solidity**: `msg.sender` → **Algorand**: `Txn.sender`
- **Solidity**: Manual overflow checks → **Algorand**: Explicit bounds validation with constants
- **Solidity**: `mapping(address => type)` → **Algorand**: `BoxMap<bytes, type>`
- **Solidity**: `emit Event(...)` → **Algorand**: `log('EventName', ...args)`

### Advanced Algorand Features:

1. **Bounds Checking with Constants**:
   ```typescript
   // Safe increment with bounds validation
   safeInc(by: int64, minValue: int64, maxValue: int64): void {
     Assert(by >= MIN_INT32 && by <= MAX_INT32);
     Assert(minValue >= MIN_INT32 && minValue <= MAX_INT32);
     Assert(maxValue >= MIN_INT32 && maxValue <= MAX_INT32);
     Assert(minValue <= maxValue);
     
     const oldValue = this.value.value;
     const newValue = oldValue + by;
     
     Assert(newValue >= minValue && newValue <= maxValue);
     Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
     
     this.value.value = newValue;
   }
   ```

2. **User-Specific Counters**:
   ```typescript
   // Track per-user increment counts
   incPersonal(by: int64): void {
     const oldValue = this.userValues(Txn.sender).exists 
       ? this.userValues(Txn.sender).value 
       : 0;
     const newValue = oldValue + by;
     
     Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
     this.userValues(Txn.sender).value = newValue;
     
     // Update counters
     const userCount = this.incrementCounts(Txn.sender).exists 
       ? this.incrementCounts(Txn.sender).value 
       : 0;
     this.incrementCounts(Txn.sender).value = userCount + 1;
   }
   ```

3. **Batch Operations**:
   ```typescript
   // Process multiple users atomically
   batchIncrement(users: bytes[], amounts: int64[]): void {
     Assert(Txn.sender === this.owner.value);
     Assert(users.length === amounts.length);
     
     for (let i = 0; i < users.length; i++) {
       // All validations and operations happen atomically
       const newValue = this.getUserValue(users[i]) + amounts[i];
       Assert(newValue >= MIN_INT32 && newValue <= MAX_INT32);
       this.userValues(users[i]).value = newValue;
     }
   }
   ```

## Usage Examples

### Solidity Usage:
```solidity
// Deploy contract
Incrementer counter = new Incrementer(0);

// Basic increment
counter.inc(5);
int32 value = counter.get(); // Returns 5

// Negative increment (decrement)
counter.inc(-2);
value = counter.get(); // Returns 3

// Personal increment
counter.incPersonal(10);
int32 personalValue = counter.getUserValue(msg.sender); // Returns 10

// Owner-only operations
counter.setValue(100);
counter.reset();

// Batch operations
address[] memory users = new address[](2);
users[0] = user1;
users[1] = user2;
int32[] memory amounts = new int32[](2);
amounts[0] = 10;
amounts[1] = 20;
counter.batchIncrement(users, amounts);
```

### Algorand Usage:
```typescript
// Deploy and test with AlgoKit
import { describe, test, expect, beforeAll } from '@jest/globals';
import { algorandFixture } from '@algorandfoundation/algokit-utils/testing';

describe('Incrementer Contract Tests', () => {
  const fixture = algorandFixture();
  let appClient: ApplicationClient;
  
  beforeAll(async () => {
    await fixture.beforeEach();
    const { algorand, testAccount } = fixture.context;
    
    appClient = algorand.client.appClient({
      app: new Incrementer(),
      sender: testAccount,
    });
    
    await appClient.create({ args: { initialValue: 0 } });
  });

  test('should increment global value', async () => {
    // Get initial value
    const initialValue = await appClient.call('get', {});
    expect(initialValue.return?.valueOf()).toBe(0n);
    
    // Increment by 5
    await appClient.call('inc', { args: { by: 5 } });
    
    // Check new value
    const newValue = await appClient.call('get', {});
    expect(newValue.return?.valueOf()).toBe(5n);
    
    // Decrement by 2
    await appClient.call('inc', { args: { by: -2 } });
    
    // Check final value
    const finalValue = await appClient.call('get', {});
    expect(finalValue.return?.valueOf()).toBe(3n);
  });

  test('should handle personal increments', async () => {
    const { testAccount } = fixture.context;
    
    // Increment personal value
    await appClient.call('incPersonal', { args: { by: 10 } });
    
    // Check personal value
    const personalValue = await appClient.call('getUserValue', {
      args: { user: testAccount.addr }
    });
    expect(personalValue.return?.valueOf()).toBe(10n);
  });

  test('should enforce bounds checking', async () => {
    // Should fail - overflow
    await expect(
      appClient.call('inc', { args: { by: 2147483648 } }) // MAX_INT32 + 1
    ).rejects.toThrow();
    
    // Should fail - underflow
    await expect(
      appClient.call('inc', { args: { by: -2147483649 } }) // MIN_INT32 - 1
    ).rejects.toThrow();
  });

  test('should handle batch operations', async () => {
    const { algorand, testAccount } = fixture.context;
    const user1 = algorand.account.random();
    const user2 = algorand.account.random();
    
    // Batch increment multiple users
    await appClient.call('batchIncrement', {
      args: {
        users: [user1.addr, user2.addr],
        amounts: [15, 25]
      }
    });
    
    // Verify user values
    const user1Value = await appClient.call('getUserValue', {
      args: { user: user1.addr }
    });
    const user2Value = await appClient.call('getUserValue', {
      args: { user: user2.addr }
    });
    
    expect(user1Value.return?.valueOf()).toBe(15n);
    expect(user2Value.return?.valueOf()).toBe(25n);
  });
});
```

### Error Handling Examples:

```typescript
// Algorand handles errors through Assert statements
// Transaction fails immediately if any Assert condition is false

// Example: Bounds checking
safeInc(by: int64, minValue: int64, maxValue: int64): void {
  const oldValue = this.value.value;
  const newValue = oldValue + by;
  
  // All these assertions must pass or transaction fails
  Assert(newValue >= minValue);
  Assert(newValue <= maxValue);
  Assert(newValue >= MIN_INT32);
  Assert(newValue <= MAX_INT32);
  
  this.value.value = newValue;
}

// Usage: Transaction will fail if bounds are exceeded
// contract.safeInc(MAX_INT32, 0, 100); // Fails if current + MAX_INT32 > 100
```

## Key Takeaways

1. **Overflow Safety**: Algorand uses explicit bounds checking with `Assert` statements and predefined constants
2. **Simplicity**: TEALScript provides TypeScript-like syntax with straightforward arithmetic operations
3. **Type Safety**: int64 is Algorand's native signed integer type, providing consistent behavior
4. **Testing**: AlgoKit provides comprehensive testing utilities with Jest integration
5. **Error Handling**: `Assert` statements cause immediate transaction failure for invalid operations
6. **Storage Efficiency**: Box storage for user data scales efficiently with usage

## Common Questions

**Q: How do I handle overflow in Algorand?**
A: Use explicit bounds checking with `Assert` statements and predefined constants. Transactions fail immediately if bounds are exceeded.

**Q: Can I use floating-point numbers in Algorand?**
A: Algorand smart contracts work with integers. Use scaled integers (e.g., multiply by 1000) for decimal precision or implement fixed-point arithmetic.

**Q: How do I implement access control in TEALScript?**
A: Store owner address in `GlobalStateKey` and use `Assert(Txn.sender === this.owner.value)` for access control. TEALScript's deterministic execution ensures security.

**Q: What's the difference between GlobalStateKey and BoxMap storage?**
A: `GlobalStateKey` is for contract-wide values (limited to 64 key-value pairs), while `BoxMap` is for user-specific data (unlimited, costs 400 microALGO per box).

**Q: How do I test arithmetic operations in Algorand?**
A: Use AlgoKit testing framework with Jest to test arithmetic behavior, including edge cases like maximum and minimum values, and overflow conditions.

**Q: How do transaction costs work for arithmetic operations?**
A: Algorand has flat transaction fees (~1000 microALGO) regardless of computation complexity. Box storage has additional costs but is very predictable.

**Q: Can I implement different arithmetic behaviors (saturating, wrapping)?**
A: Implement custom logic using conditional statements and explicit bounds checking. TEALScript allows full control over arithmetic behavior through Assert statements.
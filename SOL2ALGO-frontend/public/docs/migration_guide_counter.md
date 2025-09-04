# Counter/Incrementer Implementation: Solidity vs Algorand

## Overview
A simple counter contract that demonstrates basic arithmetic operations, state management, access control, and event emission. This example shows how to migrate from Solidity to Algorand's PyTeal/Beaker framework while handling numeric state with user tracking and administrative functions.

## Solidity Implementation

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title Counter
/// @notice A simple counter contract similar to Algo! incrementer example
/// @dev Demonstrates basic state management and access control
contract Counter {
    // State variables
    uint256 public number;
    address public owner;
    mapping(address => uint256) public userCounters;
    uint256 public totalIncrements;

    // Events
    event Incremented(address indexed user, uint256 newValue);
    event Decremented(address indexed user, uint256 newValue);
    event NumberSet(address indexed user, uint256 oldValue, uint256 newValue);
    event OwnerChanged(address indexed oldOwner, address indexed newOwner);

    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }

    /// @notice Constructor sets initial number and owner
    /// @param _initialNumber Initial value for the counter
    constructor(uint256 _initialNumber) {
        number = _initialNumber;
        owner = msg.sender;
        emit NumberSet(msg.sender, 0, _initialNumber);
    }

    /// @notice Increment the global counter
    function increment() public {
        number++;
        userCounters[msg.sender]++;
        totalIncrements++;
        emit Incremented(msg.sender, number);
    }

    /// @notice Decrement the global counter
    function decrement() public {
        require(number > 0, "Counter cannot go below zero");
        number--;
        emit Decremented(msg.sender, number);
    }

    /// @notice Set the counter to a specific value (owner only)
    /// @param newNumber The new value for the counter
    function setNumber(uint256 newNumber) public onlyOwner {
        uint256 oldNumber = number;
        number = newNumber;
        emit NumberSet(msg.sender, oldNumber, newNumber);
    }

    /// @notice Get the current counter value
    /// @return The current counter value
    function getNumber() public view returns (uint256) {
        return number;
    }

    /// @notice Get how many times a user has incremented
    /// @param user The user address
    /// @return The number of times the user has incremented
    function getUserIncrements(address user) public view returns (uint256) {
        return userCounters[user];
    }

    /// @notice Get the total number of increments by all users
    /// @return The total number of increments
    function getTotalIncrements() public view returns (uint256) {
        return totalIncrements;
    }

    /// @notice Increment by a specific amount
    /// @param amount The amount to increment by
    function incrementBy(uint256 amount) public {
        number += amount;
        userCounters[msg.sender] += amount;
        totalIncrements += amount;
        emit Incremented(msg.sender, number);
    }

    /// @notice Reset the counter to zero (owner only)
    function reset() public onlyOwner {
        uint256 oldNumber = number;
        number = 0;
        emit NumberSet(msg.sender, oldNumber, 0);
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
}
```

## Algorand Implementation

```python
"""
Algorand Counter Contract Implementation using Beaker Framework
Demonstrates basic arithmetic operations, state management, and access control
"""

from beaker import *
from pyteal import *
from typing import Final

class AlgoCounter(Application):
    """
    Algorand Counter Contract implementing basic increment/decrement operations
    with user tracking and administrative functions
    """
    
    # Global application state
    value: Final[ApplicationStateValue] = ApplicationStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="Current counter value"
    )
    
    owner: Final[ApplicationStateValue] = ApplicationStateValue(
        stack_type=TealType.bytes,
        default=Bytes(""),
        descr="Contract owner address"
    )
    
    total_increments: Final[ApplicationStateValue] = ApplicationStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="Total number of increments by all users"
    )
    
    # Account-level state for user tracking
    user_increments: Final[AccountStateValue] = AccountStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="Number of increments by this user"
    )

    @create
    def create(self, init_value: abi.Uint64) -> Expr:
        """Initialize the counter contract"""
        return Seq(
            self.value.set(init_value.get()),
            self.owner.set(Txn.sender()),
            self.total_increments.set(Int(0)),
            
            # Emit creation event
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("NumberSet:"),
                    Txn.sender(),
                    Bytes(":0:"),
                    Itob(init_value.get())
                )
            })
        )

    @external
    def get_value(self, *, output: abi.Uint64) -> Expr:
        """Get the current counter value"""
        return output.set(self.value.get())

    @external
    def get_owner(self, *, output: abi.Address) -> Expr:
        """Get the contract owner"""
        return output.set(self.owner.get())

    @external
    def get_total_increments(self, *, output: abi.Uint64) -> Expr:
        """Get total increments by all users"""
        return output.set(self.total_increments.get())

    @external
    def get_user_increments(self, user: abi.Address, *, output: abi.Uint64) -> Expr:
        """Get increments by specific user"""
        return output.set(self.user_increments[user.get()])

    @external
    def is_owner(self, account: abi.Address, *, output: abi.Bool) -> Expr:
        """Check if account is the owner"""
        return output.set(account.get() == self.owner.get())

    @external
    def increment(self) -> Expr:
        """Increment the counter by 1"""
        return self.increment_by(Int(1))

    @external
    def increment_by_amount(self, amount: abi.Uint64) -> Expr:
        """Increment the counter by specified amount"""
        return self.increment_by(amount.get())

    def increment_by(self, amount: Expr) -> Expr:
        """Internal method to increment by amount with overflow protection"""
        caller = Txn.sender()
        current_value = self.value.get()
        current_user_count = self.user_increments[caller]
        current_total = self.total_increments.get()
        
        return Seq(
            # Check for overflow
            new_value := current_value + amount,
            Assert(new_value >= current_value),  # Overflow check
            
            new_user_count := current_user_count + amount,
            Assert(new_user_count >= current_user_count),  # Overflow check
            
            new_total := current_total + amount,
            Assert(new_total >= current_total),  # Overflow check
            
            # Update state
            self.value.set(new_value),
            self.user_increments[caller].set(new_user_count),
            self.total_increments.set(new_total),
            
            # Emit increment event
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("Incremented:"),
                    caller,
                    Bytes(":"),
                    Itob(new_value)
                )
            })
        )

    @external
    def decrement(self) -> Expr:
        """Decrement the counter by 1"""
        caller = Txn.sender()
        current_value = self.value.get()
        
        return Seq(
            # Check for underflow
            Assert(current_value > Int(0)),
            
            new_value := current_value - Int(1),
            self.value.set(new_value),
            
            # Emit decrement event
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("Decremented:"),
                    caller,
                    Bytes(":"),
                    Itob(new_value)
                )
            })
        )

    @external
    def set_value(self, new_value: abi.Uint64) -> Expr:
        """Set the counter to specific value (owner only)"""
        caller = Txn.sender()
        old_value = self.value.get()
        
        return Seq(
            # Only owner can set value
            Assert(caller == self.owner.get()),
            
            # Update value
            self.value.set(new_value.get()),
            
            # Emit event
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("NumberSet:"),
                    caller,
                    Bytes(":"),
                    Itob(old_value),
                    Bytes(":"),
                    Itob(new_value.get())
                )
            })
        )

    @external
    def reset(self) -> Expr:
        """Reset the counter to zero (owner only)"""
        caller = Txn.sender()
        old_value = self.value.get()
        
        return Seq(
            # Only owner can reset
            Assert(caller == self.owner.get()),
            
            # Reset value
            self.value.set(Int(0)),
            
            # Emit event
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("NumberSet:"),
                    caller,
                    Bytes(":"),
                    Itob(old_value),
                    Bytes(":0")
                )
            })
        )

    @external
    def transfer_ownership(self, new_owner: abi.Address) -> Expr:
        """Transfer ownership to new address (owner only)"""
        caller = Txn.sender()
        old_owner = self.owner.get()
        
        return Seq(
            # Only current owner can transfer
            Assert(caller == old_owner),
            
            # Validate new owner is not zero address
            Assert(new_owner.get() != Global.zero_address()),
            
            # Transfer ownership
            self.owner.set(new_owner.get()),
            
            # Emit event
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("OwnerChanged:"),
                    old_owner,
                    Bytes(":"),
                    new_owner.get()
                )
            })
        )

    @external
    def batch_increment(self, amounts: abi.DynamicArray[abi.Uint64]) -> Expr:
        """Batch increment by multiple amounts"""
        caller = Txn.sender()
        count = abi.Uint16()
        total_amount = ScratchVar(TealType.uint64)
        index = ScratchVar(TealType.uint64)
        
        return Seq(
            amounts.length(count),
            total_amount.store(Int(0)),
            index.store(Int(0)),
            
            # Calculate total amount
            While(index.load() < count.get()).Do(
                Seq(
                    current_amount := abi.Uint64(),
                    amounts[index.load()].store_into(current_amount),
                    total_amount.store(total_amount.load() + current_amount.get()),
                    index.store(index.load() + Int(1))
                )
            ),
            
            # Perform batch increment
            self.increment_by(total_amount.load())
        )


# Deployment and interaction functions
def deploy_counter():
    """Deploy the counter contract"""
    from beaker.client import ApplicationClient
    from algosdk.v2client.algod import AlgodClient
    
    # Initialize Algorand client
    algod_client = AlgodClient("", "https://testnet-api.algonode.cloud", headers={"User-Agent": "algosdk"})
    
    # Create application client
    app_client = ApplicationClient(algod_client, AlgoCounter())
    
    # Deploy contract with initial value
    app_id, app_addr, txid = app_client.create(init_value=0)
    
    print(f"Deployed counter contract with app ID: {app_id}")
    return app_client

def increment_counter(app_client, amount: int = 1):
    """Increment the counter"""
    if amount == 1:
        result = app_client.call(AlgoCounter.increment)
    else:
        result = app_client.call(AlgoCounter.increment_by_amount, amount=amount)
    
    print(f"Counter incremented by {amount}")
    return result

def get_counter_value(app_client):
    """Get current counter value"""
    result = app_client.call(AlgoCounter.get_value)
    value = result.return_value
    print(f"Current counter value: {value}")
    return value

def get_user_stats(app_client, user_address: str):
    """Get user increment statistics"""
    result = app_client.call(AlgoCounter.get_user_increments, user=user_address)
    user_count = result.return_value
    
    total_result = app_client.call(AlgoCounter.get_total_increments)
    total_count = total_result.return_value
    
    print(f"User {user_address} increments: {user_count}")
    print(f"Total increments: {total_count}")
    
    return user_count, total_count

if __name__ == "__main__":
    # Example usage
    app_client = deploy_counter()
    
    # Increment counter
    increment_counter(app_client, 5)
    current_value = get_counter_value(app_client)
    
    # Get user statistics  
    user_stats = get_user_stats(app_client, "USER_ADDRESS_HERE")
```
```

## Key Migration Points

### 1. Data Types and Storage Architecture
**Solidity:**
- Uses `uint256` for large integers
- Automatic overflow protection in ^0.8.0
- Simple mapping-based storage
- Direct state variable access

**Algorand:**
- Uses `uint64` for most arithmetic (sufficient for counters)
- Explicit overflow checking with Assert statements
- Global state for application-wide data
- Account state for per-user data
- Structured state management with Beaker

### 2. State Storage Patterns
**Solidity:**
```solidity
uint256 public number;
address public owner;
mapping(address => uint256) public userCounters;
uint256 public totalIncrements;
```

**Algorand:**
```python
# Global application state
value: ApplicationStateValue = ApplicationStateValue(
    stack_type=TealType.uint64,
    default=Int(0)
)

owner: ApplicationStateValue = ApplicationStateValue(
    stack_type=TealType.bytes,
    default=Bytes("")
)

# Account-level state
user_increments: AccountStateValue = AccountStateValue(
    stack_type=TealType.uint64,
    default=Int(0)
)
```

### 3. Arithmetic Operations with Safety
**Solidity:**
```solidity
function increment() public {
    number++;                    // Auto overflow protection
    userCounters[msg.sender]++; 
    totalIncrements++;
    emit Incremented(msg.sender, number);
}
```

**Algorand:**
```python
def increment_by(self, amount: Expr) -> Expr:
    current_value = self.value.get()
    
    return Seq(
        # Explicit overflow checking
        new_value := current_value + amount,
        Assert(new_value >= current_value),
        
        # Update state
        self.value.set(new_value),
        self.user_increments[Txn.sender()].set(
            self.user_increments[Txn.sender()] + amount
        ),
        
        # Event emission via inner transaction
        InnerTxnBuilder.Execute({
            TxnField.note: Concat(Bytes("Incremented:"), Itob(new_value))
        })
    )
```

### 4. Access Control Implementation
**Solidity:**
```solidity
modifier onlyOwner() {
    require(msg.sender == owner, "Only owner can call this function");
    _;
}

function setNumber(uint256 newNumber) public onlyOwner {
    // function body
}
```

**Algorand:**
```python
@external
def set_value(self, new_value: abi.Uint64) -> Expr:
    caller = Txn.sender()
    
    return Seq(
        # Inline access control check
        Assert(caller == self.owner.get()),
        
        # Function body
        self.value.set(new_value.get()),
        
        # Event emission
        InnerTxnBuilder.Execute({...})
    )
```

### 5. Event System Differences
**Solidity:**
```solidity
event Incremented(address indexed user, uint256 newValue);

emit Incremented(msg.sender, number);
```

**Algorand:**
```python
# Events via inner transactions with structured notes
InnerTxnBuilder.Execute({
    TxnField.type_enum: TxnType.ApplicationCall,
    TxnField.application_id: Int(0),
    TxnField.note: Concat(
        Bytes("Incremented:"),
        Txn.sender(),
        Bytes(":"),
        Itob(new_value)
    )
})
```

### 6. Function Visibility and Returns
**Solidity:**
```solidity
function getNumber() public view returns (uint256) {
    return number;
}

function getUserIncrements(address user) public view returns (uint256) {
    return userCounters[user];
}
```

**Algorand:**
```python
@external
def get_value(self, *, output: abi.Uint64) -> Expr:
    """All external functions use ABI output parameters"""
    return output.set(self.value.get())

@external
def get_user_increments(self, user: abi.Address, *, output: abi.Uint64) -> Expr:
    return output.set(self.user_increments[user.get()])
```

### 7. Error Handling Approaches
**Solidity:**
```solidity
function decrement() public {
    require(number > 0, "Counter cannot go below zero");
    number--;
}
```

**Algorand:**
```python
@external
def decrement(self) -> Expr:
    current_value = self.value.get()
    
    return Seq(
        # Explicit validation with Assert
        Assert(current_value > Int(0)),  # Transaction fails if false
        
        new_value := current_value - Int(1),
        self.value.set(new_value)
    )
```

## Migration Steps

### Step 1: Set Up Algorand Development Environment
1. Install Python 3.8+ and required packages:
   ```bash
   pip install pyteal beaker-pyteal algosdk
   ```
2. Set up Algorand Sandbox or connect to TestNet/MainNet
3. Configure wallet and funding for deployment
4. Understand Algorand's transaction fee structure

### Step 2: Design State Architecture
1. **Identify state types**: Determine what should be global vs account-level state
2. **Choose data types**: Use `uint64` for counters (sufficient range, efficient)
3. **Plan state schema**: Design global and local state requirements
4. **Consider state limits**: 64 global keys, 16 local keys per account

### Step 3: Implement Application Class
1. Create Beaker `Application` class with state definitions
2. Define `@create` method for contract initialization
3. Add `@external` methods for public functions
4. Implement getter methods with ABI output parameters

### Step 4: Handle Arithmetic with Safety
1. Replace simple arithmetic with explicit overflow checks using `Assert`
2. Use scratch variables for complex calculations
3. Validate all inputs before performing operations
4. Handle edge cases (underflow, zero division, etc.)

### Step 5: Implement Access Control
1. Store owner address in global state
2. Add inline authorization checks using `Assert(Txn.sender() == self.owner.get())`
3. Consider role-based access if needed
4. Implement ownership transfer functionality

### Step 6: Add Event Logging
1. Use inner transactions with structured notes for events
2. Create consistent event format (e.g., "EventType:param1:param2")
3. Include relevant data in transaction notes
4. Consider event parsing for frontend integration

### Step 7: Deploy and Test
1. Write deployment scripts using ApplicationClient
2. Test all functions with various inputs
3. Verify state updates work correctly
4. Test access control and error conditions

## Common Patterns

### Safe Arithmetic Operations
```python
# Overflow-safe increment
def safe_increment(self, current: Expr, amount: Expr) -> Expr:
    return Seq(
        new_value := current + amount,
        Assert(new_value >= current),  # Overflow check
        Return(new_value)
    )

# Account state updates with default handling
def update_user_count(self, user: Expr, delta: Expr) -> Expr:
    current_count = self.user_increments[user]
    return self.user_increments[user].set(current_count + delta)
```

### Access Control Pattern
```python
def owner_only_function(self) -> Expr:
    return Seq(
        Assert(Txn.sender() == self.owner.get()),
        # Function logic here
        Return(Int(1))  # Success
    )

def multi_role_access(self, allowed_roles: Expr) -> Expr:
    caller = Txn.sender()
    return Seq(
        # Check if caller has required role
        Assert(Or(
            caller == self.owner.get(),
            self.user_roles[caller] == allowed_roles
        )),
        # Function logic here
    )
```

### Event Emission Standards
```python
def emit_counter_event(self, event_type: Expr, user: Expr, value: Expr) -> Expr:
    return InnerTxnBuilder.Execute({
        TxnField.type_enum: TxnType.ApplicationCall,
        TxnField.application_id: Int(0),
        TxnField.fee: Int(0),  # Inner transactions don't require fees
        TxnField.note: Concat(
            event_type,
            Bytes(":"),
            user,
            Bytes(":"),
            Itob(value),
            Bytes(":"),
            Itob(Global.latest_timestamp())  # Add timestamp
        )
    })
```

### Batch Operations with Loops
```python
@external
def batch_increment_multiple(self, amounts: abi.DynamicArray[abi.Uint64]) -> Expr:
    """Efficiently process multiple increments"""
    count = abi.Uint16()
    total_amount = ScratchVar(TealType.uint64)
    index = ScratchVar(TealType.uint64)
    
    return Seq(
        amounts.length(count),
        total_amount.store(Int(0)),
        index.store(Int(0)),
        
        # Calculate total first (more efficient)
        While(index.load() < count.get()).Do(
            Seq(
                current_amount := abi.Uint64(),
                amounts[index.load()].store_into(current_amount),
                total_amount.store(total_amount.load() + current_amount.get()),
                index.store(index.load() + Int(1))
            )
        ),
        
        # Single state update
        self.increment_by(total_amount.load())
    )
```

## Best Practices

### 1. State Management Efficiency
- Use global state for contract-wide data (owner, counters)
- Use account state for per-user data (balances, permissions)
- Consider box storage for large or dynamic data sets
- Minimize the number of state reads/writes per transaction

### 2. Arithmetic Safety and Validation
```python
# Always validate inputs
Assert(amount.get() > Int(0))
Assert(amount.get() <= Int(1000000))  # Reasonable upper bound

# Use explicit overflow checking
new_value := current_value + amount
Assert(new_value >= current_value)

# Handle edge cases
Assert(current_value > Int(0))  # Prevent underflow
```

### 3. Transaction Cost Optimization
- Batch related state updates together
- Use scratch variables for intermediate calculations
- Minimize inner transaction usage
- Consider using application calls vs asset transfers where appropriate

### 4. Error Handling Strategy
```python
# Use descriptive Assert conditions
Assert(Txn.sender() == self.owner.get())  # Clear authorization failure
Assert(amount.get() <= MAX_INCREMENT)     # Clear input validation failure

# Provide meaningful transaction notes for debugging
InnerTxnBuilder.Execute({
    TxnField.note: Bytes("Error: Insufficient permissions")
})
```

### 5. Security Considerations
- Always validate all inputs before processing
- Check authorization before state modifications
- Use explicit bounds checking for all arithmetic
- Consider potential attack vectors (overflow, underflow, unauthorized access)
- Test edge cases thoroughly

### 6. Deployment Configuration
```python
def configure_application():
    app_spec = AlgoCounter().build()
    
    # Set appropriate state schema
    app_spec.global_schema.num_uints = 2      # value, total_increments
    app_spec.global_schema.num_byte_slices = 1 # owner
    app_spec.local_schema.num_uints = 1       # user_increments
    
    return app_spec
```

### 7. Testing and Validation
- Test all arithmetic operations with boundary values
- Verify access control works correctly
- Test state persistence across transactions
- Validate event emission and parsing
- Test with multiple users and concurrent operations

This migration demonstrates how Solidity's simple arithmetic operations translate to Algorand's explicit, security-focused approach with proper state management, overflow protection, and efficient transaction processing.
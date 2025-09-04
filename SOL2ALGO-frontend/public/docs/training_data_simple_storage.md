### **SimpleStorage Implementation: Solidity vs. Algorand (PyTeal) - Training Data**

## **Overview**

This document provides a side-by-side comparison of a storage contract, highlighting the stark differences in how data is managed, accessed, and secured between Solidity and Algorand's PyTeal.


## **Solidity Implementation**

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title SimpleStorage
/// @notice A basic storage contract with mappings and arrays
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
    function setBalance(address account, uint256 balance) public {
        uint256 oldBalance = balances[account];
        
        if (oldBalance == 0 && balance > 0) {
            users.push(account);
            emit UserAdded(account);
        }
        
        totalSupply = totalSupply - oldBalance + balance;
        balances[account] = balance;
        
        emit BalanceSet(account, oldBalance, balance);
    }
    // (Other Solidity functions remain the same)
}
```

## **Algorand (PyTeal/Beaker) Implementation**

```python
from pyteal import *
from beaker import *

class SimpleStorageState:
    """Define application state schema"""
    total_supply = GlobalStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="Total supply across all accounts"
    )
    
    user_count = GlobalStateValue(
        stack_type=TealType.uint64, 
        default=Int(0),
        descr="Number of registered users"
    )

class SimpleStorageApp(Application):
    """Simple storage application using Beaker framework"""
    
    def __init__(self):
        super().__init__()
        self.state = SimpleStorageState()
    
    @external
    def set_balance(self, account: abi.Address, balance: abi.Uint64) -> abi.Bool:
        """Set balance for a specific account"""
        balance_key = Concat(Bytes("bal_"), account.get())
        old_balance = App.localGet(account.get(), Bytes("balance"))
        
        return Seq([
            # Check if user is new (old balance is 0 and new balance > 0)
            If(And(old_balance == Int(0), balance.get() > Int(0)))
            .Then(Seq([
                # Add to user count
                self.state.user_count.set(self.state.user_count.get() + Int(1)),
                
                # Store user in box storage for enumeration
                App.box_put(
                    Concat(Bytes("user_"), Itob(self.state.user_count.get())),
                    account.get()
                ),
                
                # Log user addition
                Log(Concat(Bytes("user_added:"), account.get()))
            ]))
            .Else(Seq()),
            
            # Update total supply
            self.state.total_supply.set(
                self.state.total_supply.get() - old_balance + balance.get()
            ),
            
            # Set new balance in local state
            App.localPut(account.get(), Bytes("balance"), balance.get()),
            
            # Log balance change
            Log(Concat(
                Bytes("balance_set:"),
                account.get(),
                Itob(old_balance),
                Itob(balance.get())
            )),
            
            abi.Bool(True)
        ])
    
    @external(read_only=True)
    def get_balance(self, account: abi.Address) -> abi.Uint64:
        """Get balance for a specific account"""
        balance = App.localGet(account.get(), Bytes("balance"))
        return abi.Uint64(balance)
    
    @external
    def set_named_value(
        self, 
        account: abi.Address, 
        name: abi.String, 
        value: abi.Uint64
    ) -> abi.Bool:
        """Set a named value for an account (equivalent to nested mapping)"""
        combined_key = Concat(
            Bytes("named_"),
            account.get(),
            Bytes("_"),
            name.get()
        )
        
        return Seq([
            App.localPut(account.get(), combined_key, value.get()),
            
            # Log value set
            Log(Concat(
                Bytes("value_set:"),
                account.get(),
                name.get(),
                Itob(value.get())
            )),
            
            abi.Bool(True)
        ])
    
    @external(read_only=True)
    def get_named_value(self, account: abi.Address, name: abi.String) -> abi.Uint64:
        """Get a named value for an account"""
        combined_key = Concat(
            Bytes("named_"),
            account.get(), 
            Bytes("_"),
            name.get()
        )
        value = App.localGet(account.get(), combined_key)
        return abi.Uint64(value)
    
    @external(read_only=True)
    def get_total_supply(self) -> abi.Uint64:
        """Get total supply across all accounts"""
        return abi.Uint64(self.state.total_supply.get())
    
    @external(read_only=True)
    def get_user_count(self) -> abi.Uint64:
        """Get number of registered users"""
        return abi.Uint64(self.state.user_count.get())
    
    @external(read_only=True)
    def get_user_at_index(self, index: abi.Uint64) -> abi.Address:
        """Get user address at specific index (array-like access)"""
        user_data = App.box_get(Concat(Bytes("user_"), Itob(index.get())))
        
        return Seq([
            Assert(user_data.hasValue()),
            abi.Address(user_data.value())
        ])

# Compile application
app_spec = SimpleStorageApp().build()

# Deployment helper
def deploy_simple_storage():
    from algosdk.v2client.algod import AlgodClient
    from beaker.client import ApplicationClient
    import algosdk
    
    algod_client = AlgodClient("", "https://testnet-api.algonode.cloud")
    
    app_client = ApplicationClient(
        algod_client=algod_client,
        app=SimpleStorageApp(),
        signer=algosdk.account.generate_account()[1]
    )
    
    app_id, app_addr, txid = app_client.create()
    print(f"Deployed SimpleStorage app with ID: {app_id}")
    
    return app_client
```


## **Migration Notes: Solidity SimpleStorage to Algorand (PyTeal)**

### **Key Differences:**

1. **Storage Model**: 
   - **Solidity**: State variables (`uint256 public balance`)
   - **Algorand**: Key-value store with global/local state and box storage

2. **Data Structures**:
   - **Solidity**: Native `mapping`, `address[]`, nested structures
   - **Algorand**: Key-value pairs, box storage for arrays, flattened keys for nested mappings

3. **Function Architecture**:
   - **Solidity**: Named functions with parameters
   - **Algorand**: ABI methods with decorators (`@external`, `@internal`)

4. **Data Types**:
   - **Solidity**: `uint256`, `address`, `string`, `bool`
   - **Algorand**: `Int` (64-bit), `Bytes`, ABI types (`abi.Uint64`, `abi.Address`)

5. **Events and Logging**:
   - **Solidity**: Native `event` emission
   - **Algorand**: `Log()` function for blockchain logging

### **Storage Migration Patterns**

| **Solidity Pattern** | **Algorand Equivalent** |
|---------------------|------------------------|
| `mapping(address => uint256) balances;` | `App.localPut(account, Bytes("balance"), value)` |
| `mapping(address => mapping(string => uint256))` | `App.localPut(account, Concat(Bytes("named_"), name), value)` |
| `address[] public users;` | Box storage: `App.box_put(Concat(Bytes("user_"), index), address)` |
| `uint256 public totalSupply;` | Global state: `GlobalStateValue(stack_type=TealType.uint64)` |
| `require(condition, "message")` | `Assert(condition)` |
| `msg.sender` | `Txn.sender()` |
| `emit Event(...)` | `Log(Concat(Bytes("event:"), data))` |

### **Migration Steps:**

1. **Identify State Categories**:
   - Global shared data → Global state
   - User-specific data → Local state  
   - Dynamic arrays → Box storage

2. **Design State Schema**:
   - Create `GlobalStateValue` for shared variables
   - Use local state for per-user balances
   - Use box storage for enumerable data

3. **Convert Functions to ABI Methods**:
   - Add `@external` decorator for public functions
   - Use `@external(read_only=True)` for view functions
   - Define proper ABI parameter types

4. **Handle Data Persistence**:
   - Replace mappings with `App.localPut/localGet`
   - Use `App.globalPut/globalGet` for global state
   - Implement array operations with box storage

5. **Add Proper Error Handling**:
   - Replace `require()` with `Assert()`
   - Handle edge cases explicitly
   - Validate all inputs before state changes


### **Usage Examples**

#### **Solidity Usage:**

```solidity
// Deploy contract
SimpleStorage storage = new SimpleStorage();

// Interact with contract
storage.setBalance(user1, 1000);
uint256 balance = storage.balances(user1);
storage.setNamedValue(user1, "score", 95);
```

#### **Algorand Usage with Beaker:**

```python
from algosdk.v2client.algod import AlgodClient
from algosdk import account, mnemonic
from beaker.client import ApplicationClient

# Set up client
algod_client = AlgodClient("", "https://testnet-api.algonode.cloud")
creator_private_key = account.generate_account()[1]

# Deploy and create application client
app_client = ApplicationClient(
    algod_client=algod_client,
    app=SimpleStorageApp(),
    signer=creator_private_key
)

# Create the application
app_id, app_addr, _ = app_client.create()
print(f"Application created with ID: {app_id}")

# User must opt-in to store local state
user_address = "USER_ADDRESS_HERE"
user_private_key = "USER_PRIVATE_KEY_HERE"

app_client.opt_in(signer=user_private_key)

# Set balance for user
result = app_client.call(
    method=SimpleStorageApp.set_balance,
    account=user_address,
    balance=1000,
    signer=creator_private_key
)

# Get balance
balance = app_client.call(
    method=SimpleStorageApp.get_balance,
    account=user_address,
    signer=creator_private_key
)
print(f"Balance: {balance.return_value}")

# Set named value
app_client.call(
    method=SimpleStorageApp.set_named_value,
    account=user_address,
    name="score",
    value=95,
    signer=creator_private_key
)

# Get named value
score = app_client.call(
    method=SimpleStorageApp.get_named_value,
    account=user_address,
    name="score",
    signer=creator_private_key
)
print(f"Score: {score.return_value}")
```

#### **Testing Example:**

```python
import pytest
from algosdk.v2client.algod import AlgodClient
from beaker.sandbox import SandboxAccount
from beaker.client import ApplicationClient

class TestSimpleStorage:
    @pytest.fixture
    def app_client(self):
        """Set up application client for testing"""
        algod_client = AlgodClient("a" * 64, "http://localhost:4001")
        creator = SandboxAccount()
        
        client = ApplicationClient(
            algod_client=algod_client,
            app=SimpleStorageApp(),
            signer=creator.signer
        )
        
        client.create()
        return client, creator
    
    def test_set_and_get_balance(self, app_client):
        """Test basic balance operations"""
        client, creator = app_client
        user = SandboxAccount()
        
        # User must opt-in first
        client.opt_in(signer=user.signer)
        
        # Set balance
        result = client.call(
            SimpleStorageApp.set_balance,
            account=user.address,
            balance=1000,
            signer=creator.signer
        )
        assert result.return_value == 1  # True
        
        # Get balance
        balance = client.call(
            SimpleStorageApp.get_balance,
            account=user.address,
            signer=creator.signer
        )
        assert balance.return_value == 1000
    
    def test_total_supply_tracking(self, app_client):
        """Test total supply is correctly tracked"""
        client, creator = app_client
        user1, user2 = SandboxAccount(), SandboxAccount()
        
        # Both users opt-in
        client.opt_in(signer=user1.signer)
        client.opt_in(signer=user2.signer)
        
        # Set balances
        client.call(SimpleStorageApp.set_balance, account=user1.address, balance=500, signer=creator.signer)
        client.call(SimpleStorageApp.set_balance, account=user2.address, balance=300, signer=creator.signer)
        
        # Check total supply
        total = client.call(SimpleStorageApp.get_total_supply, signer=creator.signer)
        assert total.return_value == 800
    
    def test_named_values(self, app_client):
        """Test named value functionality"""
        client, creator = app_client
        user = SandboxAccount()
        
        client.opt_in(signer=user.signer)
        
        # Set named values
        client.call(SimpleStorageApp.set_named_value, account=user.address, name="score", value=95, signer=creator.signer)
        client.call(SimpleStorageApp.set_named_value, account=user.address, name="level", value=42, signer=creator.signer)
        
        # Get named values
        score = client.call(SimpleStorageApp.get_named_value, account=user.address, name="score", signer=creator.signer)
        level = client.call(SimpleStorageApp.get_named_value, account=user.address, name="level", signer=creator.signer)
        
        assert score.return_value == 95
        assert level.return_value == 42
```

## **Advanced Patterns**

### **State Management Best Practices**

#### **Solidity:**
```solidity
contract AdvancedStorage {
    struct UserData {
        uint256 balance;
        string name;
        bool active;
        uint256[] scores;
    }
    
    mapping(address => UserData) public users;
    
    function updateUser(address user, UserData memory data) public {
        users[user] = data;
    }
}
```

#### **Algorand:**
```python
class AdvancedStorageApp(Application):
    @external
    def update_user(
        self,
        user: abi.Address,
        balance: abi.Uint64,
        name: abi.String,
        active: abi.Bool,
        scores: abi.DynamicArray[abi.Uint64]
    ) -> abi.Bool:
        return Seq([
            # Store individual fields in local state
            App.localPut(user.get(), Bytes("balance"), balance.get()),
            App.localPut(user.get(), Bytes("name"), name.get()),
            App.localPut(user.get(), Bytes("active"), active.get()),
            
            # Store array in box storage
            App.box_put(
                Concat(Bytes("scores_"), user.get()),
                scores.encode()  # Serialize array data
            ),
            
            abi.Bool(True)
        ])
    
    @external(read_only=True)
    def get_user_scores(self, user: abi.Address) -> abi.DynamicArray[abi.Uint64]:
        """Get user scores array from box storage"""
        scores_data = App.box_get(Concat(Bytes("scores_"), user.get()))
        
        return Seq([
            Assert(scores_data.hasValue()),
            abi.DynamicArray[abi.Uint64].decode(scores_data.value())
        ])
```

### **Event Logging Patterns**

#### **Solidity:**
```solidity
event UserUpdated(
    address indexed user,
    uint256 oldBalance,
    uint256 newBalance,
    string data
);

emit UserUpdated(user, oldBal, newBal, "updated");
```

#### **Algorand:**
```python
# Use structured logging with Log()
Log(Concat(
    Bytes("user_updated:"),
    user.get(),
    Bytes("|old:"), Itob(old_balance),
    Bytes("|new:"), Itob(new_balance),
    Bytes("|data:"), Bytes("updated")
))

# Or use inner transactions for more complex logging
InnerTxnBuilder.Begin()
InnerTxnBuilder.SetFields({
    TxnField.type_enum: TxnType.Payment,
    TxnField.amount: Int(0),  # Zero-amount transaction for logging
    TxnField.receiver: Global.current_application_address(),
    TxnField.note: Concat(Bytes("event:user_updated:"), user.get())
})
InnerTxnBuilder.Submit()
```

## **Performance Considerations**

### **Algorand-Specific Optimizations**
1. **Local State Limits**: Each account can store 16 key-value pairs
2. **Box Storage**: Use for larger data structures and arrays
3. **Global State Limits**: 64 key-value pairs per application
4. **Transaction Costs**: Minimize state operations to reduce fees

### **Migration Checklist**
- [ ] Identify all Solidity state variables
- [ ] Map to appropriate Algorand storage type
- [ ] Design key naming conventions
- [ ] Implement proper opt-in logic
- [ ] Add comprehensive error handling
- [ ] Create deployment and testing scripts
- [ ] Optimize for transaction costs
- [ ] Test on Algorand TestNet
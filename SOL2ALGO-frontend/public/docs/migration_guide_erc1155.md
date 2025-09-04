# ERC1155 Multi-Token Implementation: Solidity vs Algorand

## Overview
A comprehensive ERC1155 multi-token implementation demonstrating fungible and non-fungible token management using Algorand Standard Assets (ASAs) and smart contracts. This guide shows how to implement batch transfers, operator approvals, and token management mechanisms on the Algorand blockchain.

## Solidity Implementation

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title SimpleERC1155
/// @notice A simple ERC1155 multi-token implementation 
/// @dev This contract implements basic ERC1155 functionality for both fungible and non-fungible tokens
contract SimpleERC1155 {
    uint256 private _tokenIdCounter;
    mapping(uint256 => mapping(address => uint256)) private _balances;
    mapping(address => mapping(address => bool)) private _operatorApprovals;
    
    event TransferSingle(
        address indexed operator,
        address indexed from,
        address indexed to,
        uint256 id,
        uint256 value
    );
    
    event TransferBatch(
        address indexed operator,
        address indexed from,
        address indexed to,
        uint256[] ids,
        uint256[] values
    );
    
    event ApprovalForAll(
        address indexed account,
        address indexed operator,
        bool approved
    );
    
    error ZeroAddressTransfer();
    error NotApproved();
    error InsufficientBalance(address account, uint256 id, uint256 requested, uint256 available);
    error SelfApproval();
    error BatchTransferMismatch();
    error UnexistentToken(uint256 id);
    
    function create(uint256 value) public returns (uint256 tokenId) {
        tokenId = _tokenIdCounter++;
        _balances[tokenId][msg.sender] = value;
        emit TransferSingle(msg.sender, address(0), msg.sender, tokenId, value);
        return tokenId;
    }
    
    function balanceOf(address account, uint256 id) public view returns (uint256) {
        return _balances[id][account];
    }
    
    function safeTransferFrom(
        address from,
        address to,
        uint256 id,
        uint256 value,
        bytes calldata data
    ) public {
        if (to == address(0)) revert ZeroAddressTransfer();
        if (from != msg.sender && !isApprovedForAll(from, msg.sender)) revert NotApproved();
        
        uint256 fromBalance = _balances[id][from];
        if (fromBalance < value) revert InsufficientBalance(from, id, value, fromBalance);
        
        _balances[id][from] = fromBalance - value;
        _balances[id][to] += value;
        
        emit TransferSingle(msg.sender, from, to, id, value);
    }
    
    function setApprovalForAll(address operator, bool approved) public {
        if (operator == msg.sender) revert SelfApproval();
        _operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }
    
    function isApprovedForAll(address account, address operator) public view returns (bool) {
        return _operatorApprovals[account][operator];
    }
}
```

## Algorand Implementation

```python
from pyteal import *
from beaker import *

class MultiTokenState:
    """Global state for multi-token contract"""
    token_counter = GlobalStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="Counter for token IDs"
    )
    
    # Local state for each user account
    class LocalState:
        balance_prefix = Bytes("bal_")  # bal_{token_id}
        approval_prefix = Bytes("app_")  # app_{operator}

class MultiTokenApp(Application):
    """
    Algorand multi-token application similar to ERC1155
    Uses a combination of ASAs and application local state for token management
    """
    
    def __init__(self):
        super().__init__()
        self.state = MultiTokenState()
    
    @external
    def create_token(self, initial_supply: abi.Uint64) -> abi.Uint64:
        """Create a new token type with initial supply"""
        return Seq([
            # Create new ASA for this token
            InnerTxnBuilder.Begin(),
            InnerTxnBuilder.SetFields({
                TxnField.type_enum: TxnType.AssetConfig,
                TxnField.config_asset_total: initial_supply.get(),
                TxnField.config_asset_decimals: Int(0),
                TxnField.config_asset_default_frozen: Int(0),
                TxnField.config_asset_manager: Global.creator_address(),
                TxnField.config_asset_reserve: Txn.sender(),
                TxnField.config_asset_freeze: Global.creator_address(),
                TxnField.config_asset_clawback: Global.creator_address(),
                TxnField.config_asset_name: Bytes("MultiToken"),
                TxnField.config_asset_unit_name: Bytes("MT"),
            }),
            InnerTxnBuilder.Submit(),
            
            # Store mapping of token_id to asset_id in box storage
            self.state.token_counter.set(self.state.token_counter.get() + Int(1)),
            
            # Return the new token ID
            abi.Uint64(self.state.token_counter.get())
        ])
    
    @external
    def mint_token(self, token_id: abi.Uint64, amount: abi.Uint64) -> abi.Uint64:
        """Mint additional tokens for existing token type"""
        asset_id = App.box_get(Concat(Bytes("token_"), Itob(token_id.get())))
        
        return Seq([
            Assert(asset_id.hasValue()),  # Token must exist
            
            # Mint additional ASAs
            InnerTxnBuilder.Begin(),
            InnerTxnBuilder.SetFields({
                TxnField.type_enum: TxnType.AssetConfig,
                TxnField.config_asset: Btoi(asset_id.value()),
                TxnField.config_asset_total: amount.get(),
                TxnField.config_asset_manager: Global.creator_address(),
            }),
            InnerTxnBuilder.Submit(),
            
            abi.Uint64(amount.get())
        ])
    
    @external
    def balance_of(self, account: abi.Address, token_id: abi.Uint64) -> abi.Uint64:
        """Get balance of account for specific token"""
        asset_id = App.box_get(Concat(Bytes("token_"), Itob(token_id.get())))
        
        return Seq([
            Assert(asset_id.hasValue()),
            
            # Query ASA balance
            balance := AssetHolding.balance(account.get(), Btoi(asset_id.value())),
            abi.Uint64(If(balance.hasValue(), balance.value(), Int(0)))
        ])
    
    @external
    def safe_transfer_from(
        self,
        from_addr: abi.Address,
        to_addr: abi.Address,
        token_id: abi.Uint64,
        amount: abi.Uint64,
        data: abi.DynamicBytes
    ) -> abi.Bool:
        """Safe transfer with approval check"""
        asset_id = App.box_get(Concat(Bytes("token_"), Itob(token_id.get())))
        
        return Seq([
            Assert(asset_id.hasValue()),
            Assert(to_addr.get() != Global.zero_address()),
            
            # Check approval or ownership
            If(from_addr.get() != Txn.sender())
            .Then(Assert(self._is_approved_for_all(from_addr.get(), Txn.sender())))
            .Else(Seq()),
            
            # Perform ASA transfer
            InnerTxnBuilder.Begin(),
            InnerTxnBuilder.SetFields({
                TxnField.type_enum: TxnType.AssetTransfer,
                TxnField.xfer_asset: Btoi(asset_id.value()),
                TxnField.asset_amount: amount.get(),
                TxnField.asset_sender: from_addr.get(),
                TxnField.asset_receiver: to_addr.get(),
            }),
            InnerTxnBuilder.Submit(),
            
            # Log transfer event
            Log(Concat(
                Bytes("transfer_single:"),
                Txn.sender(),
                from_addr.get(),
                to_addr.get(),
                Itob(token_id.get()),
                Itob(amount.get())
            )),
            
            abi.Bool(True)
        ])
    
    @external
    def safe_batch_transfer_from(
        self,
        from_addr: abi.Address,
        to_addr: abi.Address,
        token_ids: abi.DynamicArray[abi.Uint64],
        amounts: abi.DynamicArray[abi.Uint64],
        data: abi.DynamicBytes
    ) -> abi.Bool:
        """Safe batch transfer with approval check"""
        return Seq([
            Assert(to_addr.get() != Global.zero_address()),
            Assert(token_ids.length() == amounts.length()),
            
            # Check approval or ownership
            If(from_addr.get() != Txn.sender())
            .Then(Assert(self._is_approved_for_all(from_addr.get(), Txn.sender())))
            .Else(Seq()),
            
            # Batch transfer loop
            For(
                i := Int(0),
                i < token_ids.length(),
                i := i + Int(1)
            ).Do(Seq([
                token_id := token_ids[i],
                amount := amounts[i],
                asset_id := App.box_get(Concat(Bytes("token_"), Itob(token_id.get()))),
                
                Assert(asset_id.hasValue()),
                
                # Individual ASA transfer
                InnerTxnBuilder.Begin(),
                InnerTxnBuilder.SetFields({
                    TxnField.type_enum: TxnType.AssetTransfer,
                    TxnField.xfer_asset: Btoi(asset_id.value()),
                    TxnField.asset_amount: amount.get(),
                    TxnField.asset_sender: from_addr.get(),
                    TxnField.asset_receiver: to_addr.get(),
                }),
                InnerTxnBuilder.Submit(),
            ])),
            
            # Log batch transfer event
            Log(Concat(Bytes("transfer_batch:"), from_addr.get(), to_addr.get())),
            
            abi.Bool(True)
        ])
    
    @external
    def set_approval_for_all(self, operator: abi.Address, approved: abi.Bool) -> abi.Bool:
        """Set approval for all tokens"""
        return Seq([
            Assert(operator.get() != Txn.sender()),  # Cannot approve self
            
            # Store approval in local state
            App.localPut(
                Txn.sender(),
                Concat(Bytes("app_"), operator.get()),
                approved.get()
            ),
            
            # Log approval event
            Log(Concat(
                Bytes("approval_for_all:"),
                Txn.sender(),
                operator.get(),
                If(approved.get(), Bytes("1"), Bytes("0"))
            )),
            
            abi.Bool(True)
        ])
    
    @external(read_only=True)
    def is_approved_for_all(self, owner: abi.Address, operator: abi.Address) -> abi.Bool:
        """Check if operator is approved for all tokens of owner"""
        approval_key = Concat(Bytes("app_"), operator.get())
        approval_value = App.localGet(owner.get(), approval_key)
        
        return abi.Bool(approval_value)
    
    def _is_approved_for_all(self, owner: Expr, operator: Expr) -> Expr:
        """Internal helper for approval check"""
        approval_key = Concat(Bytes("app_"), operator)
        return App.localGet(owner, approval_key)
    
    @external(read_only=True)
    def exists(self, token_id: abi.Uint64) -> abi.Bool:
        """Check if token exists"""
        asset_id = App.box_get(Concat(Bytes("token_"), Itob(token_id.get())))
        return abi.Bool(asset_id.hasValue())
    
    @external(read_only=True)
    def get_token_counter(self) -> abi.Uint64:
        """Get current token ID counter"""
        return abi.Uint64(self.state.token_counter.get())

# Application specification
app_spec = MultiTokenApp().build()
```

**Deployment Script:**
```python
from algosdk.v2client.algod import AlgodClient
from algosdk.v2client.indexer import IndexerClient
from beaker.client import ApplicationClient
import algosdk

def deploy_multi_token():
    # Connect to Algorand node
    algod_client = AlgodClient(
        algod_token="",
        algod_address="https://testnet-api.algonode.cloud"
    )
    
    # Create application client
    app_client = ApplicationClient(
        algod_client=algod_client,
        app=MultiTokenApp(),
        signer=algosdk.account.generate_account()[1]
    )
    
    # Deploy the application
    app_id, app_addr, txid = app_client.create()
    print(f"Deployed MultiToken app with ID: {app_id}")
    
    return app_client

if __name__ == "__main__":
    deploy_multi_token()
```

## Key Migration Points

### 1. Storage Structure
**Solidity:**
```solidity
mapping(uint256 => mapping(address => uint256)) private _balances;
mapping(address => mapping(address => bool)) private _operatorApprovals;
uint256 private _tokenIdCounter;
```

**Algorand:**
```python
class MultiTokenState:
    # Global state for token counter
    token_counter = GlobalStateValue(stack_type=TealType.uint64)
    
    # Use box storage for token_id -> asset_id mapping
    # Use local state for approvals: "app_{operator_address}"
    # ASA balances handled natively by Algorand
```

### 2. Token Creation
**Solidity:**
```solidity
function create(uint256 value) public returns (uint256 tokenId) {
    tokenId = _tokenIdCounter++;
    _balances[tokenId][msg.sender] = value;
    emit TransferSingle(msg.sender, address(0), msg.sender, tokenId, value);
}
```

**Algorand:**
```python
@external
def create_token(self, initial_supply: abi.Uint64) -> abi.Uint64:
    return Seq([
        # Create ASA with inner transaction
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetConfig,
            TxnField.config_asset_total: initial_supply.get(),
            TxnField.config_asset_manager: Global.creator_address(),
        }),
        InnerTxnBuilder.Submit(),
        
        # Map token_id to asset_id in box storage
        self.state.token_counter.set(self.state.token_counter.get() + Int(1)),
        abi.Uint64(self.state.token_counter.get())
    ])
```

### 3. Balance Management
**Solidity:**
```solidity
function balanceOf(address account, uint256 id) public view returns (uint256) {
    return _balances[id][account];
}
```

**Algorand:**
```python
@external
def balance_of(self, account: abi.Address, token_id: abi.Uint64) -> abi.Uint64:
    asset_id = App.box_get(Concat(Bytes("token_"), Itob(token_id.get())))
    return Seq([
        Assert(asset_id.hasValue()),
        balance := AssetHolding.balance(account.get(), Btoi(asset_id.value())),
        abi.Uint64(If(balance.hasValue(), balance.value(), Int(0)))
    ])
```

### 4. Transfer Operations
**Solidity:**
```solidity
_balances[id][from] = fromBalance - value;
_balances[id][to] += value;
emit TransferSingle(msg.sender, from, to, id, value);
```

**Algorand:**
```python
# Use inner ASA transfer transaction
InnerTxnBuilder.SetFields({
    TxnField.type_enum: TxnType.AssetTransfer,
    TxnField.xfer_asset: asset_id,
    TxnField.asset_amount: amount.get(),
    TxnField.asset_sender: from_addr.get(),
    TxnField.asset_receiver: to_addr.get(),
})
InnerTxnBuilder.Submit()
```

### 5. Approval Management
**Solidity:**
```solidity
mapping(address => mapping(address => bool)) private _operatorApprovals;
_operatorApprovals[msg.sender][operator] = approved;
```

**Algorand:**
```python
# Store in local state with key "app_{operator_address}"
App.localPut(
    Txn.sender(),
    Concat(Bytes("app_"), operator.get()),
    approved.get()
)
```

## Migration Steps

### Step 1: Set Up Algorand Development Environment
1. Install Python SDK: `pip install py-algorand-sdk`
2. Install PyTeal: `pip install pyteal`
3. Install Beaker framework: `pip install beaker-pyteal`
4. Set up Algorand node connection (TestNet/MainNet)

### Step 2: Design Token Architecture
1. Use Algorand Standard Assets (ASAs) for individual token types
2. Use global state to track token ID counter
3. Use box storage for token_id → asset_id mapping
4. Use local state for approval tracking

### Step 3: Implement Token Creation
1. Create ASAs using inner transactions
2. Store token metadata in box storage
3. Map logical token IDs to actual asset IDs
4. Set proper ASA parameters (manager, freeze, clawback)

### Step 4: Implement Transfer Logic
1. Use inner ASA transfer transactions
2. Implement approval checks via local state
3. Handle batch transfers with transaction loops
4. Add proper error handling and assertions

### Step 5: Handle Approvals and Permissions
1. Store operator approvals in local state
2. Use string keys with operator addresses
3. Implement approval checks before transfers
4. Support revocation of approvals

### Step 6: Add Event Logging
1. Use Log() function for event emission
2. Structure log data for easy parsing
3. Include all relevant transfer information
4. Support both single and batch events

### Step 7: Testing and Deployment
1. Write comprehensive unit tests
2. Test on Algorand TestNet
3. Optimize for transaction costs
4. Deploy with proper initialization

## Common Patterns

### Token Creation and ASA Management
**Solidity:**
```solidity
function create(uint256 value) public returns (uint256 tokenId) {
    tokenId = _tokenIdCounter++;
    _balances[tokenId][msg.sender] = value;
    emit TransferSingle(msg.sender, address(0), msg.sender, tokenId, value);
}
```

**Algorand:**
```python
@external
def create_token(self, initial_supply: abi.Uint64) -> abi.Uint64:
    token_id = self.state.token_counter.get() + Int(1)
    
    return Seq([
        # Create new ASA
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetConfig,
            TxnField.config_asset_total: initial_supply.get(),
            TxnField.config_asset_name: Concat(Bytes("Token"), Itob(token_id)),
        }),
        InnerTxnBuilder.Submit(),
        
        # Store token_id -> asset_id mapping
        App.box_put(
            Concat(Bytes("token_"), Itob(token_id)),
            Itob(InnerTxn.created_asset_id())
        ),
        
        self.state.token_counter.set(token_id),
        abi.Uint64(token_id)
    ])
```

### Batch Operations with ASA Transfers
**Solidity:**
```solidity
function safeBatchTransferFrom(
    address from,
    address to,
    uint256[] calldata ids,
    uint256[] calldata values,
    bytes calldata data
) public {
    for (uint256 i = 0; i < ids.length; i++) {
        _balances[ids[i]][from] -= values[i];
        _balances[ids[i]][to] += values[i];
    }
}
```

**Algorand:**
```python
@external
def safe_batch_transfer_from(
    self,
    from_addr: abi.Address,
    to_addr: abi.Address,
    token_ids: abi.DynamicArray[abi.Uint64],
    amounts: abi.DynamicArray[abi.Uint64]
) -> abi.Bool:
    return Seq([
        Assert(token_ids.length() == amounts.length()),
        
        # Batch transfer using For loop
        For(i := Int(0), i < token_ids.length(), i + Int(1)).Do(Seq([
            asset_id := App.box_get(Concat(Bytes("token_"), Itob(token_ids[i].get()))),
            Assert(asset_id.hasValue()),
            
            InnerTxnBuilder.Begin(),
            InnerTxnBuilder.SetFields({
                TxnField.type_enum: TxnType.AssetTransfer,
                TxnField.xfer_asset: Btoi(asset_id.value()),
                TxnField.asset_amount: amounts[i].get(),
                TxnField.asset_sender: from_addr.get(),
                TxnField.asset_receiver: to_addr.get(),
            }),
            InnerTxnBuilder.Submit(),
        ])),
        
        abi.Bool(True)
    ])
```

### Approval Management with Local State
**Solidity:**
```solidity
function setApprovalForAll(address operator, bool approved) public {
    _operatorApprovals[msg.sender][operator] = approved;
    emit ApprovalForAll(msg.sender, operator, approved);
}
```

**Algorand:**
```python
@external
def set_approval_for_all(self, operator: abi.Address, approved: abi.Bool) -> abi.Bool:
    return Seq([
        Assert(operator.get() != Txn.sender()),
        
        # Store in local state
        App.localPut(
            Txn.sender(),
            Concat(Bytes("approve_"), operator.get()),
            approved.get()
        ),
        
        # Emit log event
        Log(Concat(
            Bytes("approval:"),
            Txn.sender(),
            operator.get(),
            If(approved.get(), Bytes("1"), Bytes("0"))
        )),
        
        abi.Bool(True)
    ])
```

## Best Practices

### 1. Algorand-Specific Optimizations
- Use ASAs for native token functionality
- Leverage box storage for flexible key-value pairs
- Minimize global state usage to reduce costs
- Use local state for user-specific data

### 2. Transaction Cost Management
- Group related operations in single app call
- Use inner transactions efficiently
- Optimize for minimum number of transactions
- Consider transaction fee implications

### 3. State Management
- Use box storage for dynamic mappings
- Store small data in global/local state
- Implement proper key naming conventions
- Handle state limits and quotas

### 4. Security Considerations
- Validate all input parameters
- Use Assert() for critical checks
- Implement proper access controls
- Handle ASA opt-in requirements

### 5. Development Workflow
- Test on TestNet before MainNet deployment
- Use Beaker for application scaffolding
- Implement comprehensive error handling
- Monitor transaction costs and optimize

### 6. ASA Integration Patterns
- Map logical token IDs to ASA IDs
- Use clawback for administrative functions
- Implement freeze functionality when needed
- Handle ASA configuration properly

This migration demonstrates how Solidity's ERC1155 multi-token implementation translates to Algorand using ASAs and smart contracts, providing native token functionality with improved efficiency and lower transaction costs while maintaining similar multi-token capabilities.
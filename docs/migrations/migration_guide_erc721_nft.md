# ERC721/NFT Implementation: Solidity vs Algorand

## Overview
A comprehensive Non-Fungible Token (NFT) implementation demonstrating unique token creation, ownership tracking, approval mechanisms, and metadata management. This example shows how to handle complex token operations, batch minting, and advanced ERC721 features when migrating from Solidity to Algorand's smart contract ecosystem using PyTeal/Beaker and ARC-3/ARC-19 standards.

## Solidity Implementation

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title SimpleNFT
/// @notice A simple NFT contract implementing basic ERC721 functionality
/// @dev Demonstrates NFT minting, transfers, and metadata without external dependencies
contract SimpleNFT {
    // Token name and symbol
    string public name;
    string public symbol;
    
    // State variables
    uint256 public totalSupply;
    uint256 public nextTokenId;
    address public owner;
    string public baseURI;
    
    // Mappings
    mapping(uint256 => address) public ownerOf;
    mapping(address => uint256) public balanceOf;
    mapping(uint256 => address) public getApproved;
    mapping(address => mapping(address => bool)) public isApprovedForAll;
    mapping(uint256 => string) public tokenURI;
    
    // Events
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event TokenMinted(address indexed to, uint256 indexed tokenId, string tokenURI);
    event BaseURIChanged(string newBaseURI);
    
    // Custom errors
    error TokenDoesNotExist(uint256 tokenId);
    error NotAuthorized(address caller);
    error InvalidRecipient(address to);
    error TokenAlreadyExists(uint256 tokenId);
    
    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }
    
    modifier tokenExists(uint256 tokenId) {
        if (ownerOf[tokenId] == address(0)) {
            revert TokenDoesNotExist(tokenId);
        }
        _;
    }
    
    /// @notice Constructor sets name, symbol, and owner
    /// @param _name Token name
    /// @param _symbol Token symbol
    /// @param _baseURI Base URI for token metadata
    constructor(string memory _name, string memory _symbol, string memory _baseURI) {
        name = _name;
        symbol = _symbol;
        baseURI = _baseURI;
        owner = msg.sender;
        nextTokenId = 1;
    }
    
    /// @notice Mint a new NFT
    /// @param to Recipient address
    /// @param uri Token URI for metadata
    /// @return tokenId The ID of the newly minted token
    function mint(address to, string memory uri) public onlyOwner returns (uint256) {
        if (to == address(0)) {
            revert InvalidRecipient(to);
        }
        
        uint256 tokenId = nextTokenId;
        nextTokenId++;
        totalSupply++;
        
        ownerOf[tokenId] = to;
        balanceOf[to]++;
        tokenURI[tokenId] = uri;
        
        emit Transfer(address(0), to, tokenId);
        emit TokenMinted(to, tokenId, uri);
        
        return tokenId;
    }
    
    /// @notice Batch mint multiple NFTs
    /// @param to Recipient address
    /// @param uris Array of token URIs
    /// @return tokenIds Array of newly minted token IDs
    function batchMint(address to, string[] memory uris) public onlyOwner returns (uint256[] memory) {
        if (to == address(0)) {
            revert InvalidRecipient(to);
        }
        
        uint256[] memory tokenIds = new uint256[](uris.length);
        
        for (uint256 i = 0; i < uris.length; i++) {
            uint256 tokenId = nextTokenId;
            nextTokenId++;
            totalSupply++;
            
            ownerOf[tokenId] = to;
            tokenURI[tokenId] = uris[i];
            tokenIds[i] = tokenId;
            
            emit Transfer(address(0), to, tokenId);
            emit TokenMinted(to, tokenId, uris[i]);
        }
        
        balanceOf[to] += uris.length;
        
        return tokenIds;
    }
    
    /// @notice Transfer token from one address to another
    /// @param from Current owner
    /// @param to New owner
    /// @param tokenId Token ID to transfer
    function transferFrom(address from, address to, uint256 tokenId) public tokenExists(tokenId) {
        if (to == address(0)) {
            revert InvalidRecipient(to);
        }
        
        address tokenOwner = ownerOf[tokenId];
        if (from != tokenOwner) {
            revert NotAuthorized(msg.sender);
        }
        
        if (msg.sender != tokenOwner && 
            msg.sender != getApproved[tokenId] && 
            !isApprovedForAll[tokenOwner][msg.sender]) {
            revert NotAuthorized(msg.sender);
        }
        
        // Clear approval
        getApproved[tokenId] = address(0);
        
        // Transfer token
        ownerOf[tokenId] = to;
        balanceOf[from]--;
        balanceOf[to]++;
        
        emit Transfer(from, to, tokenId);
    }
    
    /// @notice Approve another address to transfer a specific token
    /// @param to Address to approve
    /// @param tokenId Token ID to approve
    function approve(address to, uint256 tokenId) public tokenExists(tokenId) {
        address tokenOwner = ownerOf[tokenId];
        if (msg.sender != tokenOwner && !isApprovedForAll[tokenOwner][msg.sender]) {
            revert NotAuthorized(msg.sender);
        }
        
        getApproved[tokenId] = to;
        emit Approval(tokenOwner, to, tokenId);
    }
    
    /// @notice Set approval for all tokens
    /// @param operator Address to set approval for
    /// @param approved Whether to approve or revoke approval
    function setApprovalForAll(address operator, bool approved) public {
        isApprovedForAll[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }
    
    /// @notice Burn a token
    /// @param tokenId Token ID to burn
    function burn(uint256 tokenId) public tokenExists(tokenId) {
        address tokenOwner = ownerOf[tokenId];
        if (msg.sender != tokenOwner && msg.sender != owner) {
            revert NotAuthorized(msg.sender);
        }
        
        // Clear approval
        getApproved[tokenId] = address(0);
        
        // Update balances
        balanceOf[tokenOwner]--;
        totalSupply--;
        
        // Remove token
        ownerOf[tokenId] = address(0);
        tokenURI[tokenId] = "";
        
        emit Transfer(tokenOwner, address(0), tokenId);
    }
    
    /// @notice Get token URI
    /// @param tokenId Token ID
    /// @return The token URI
    function getTokenURI(uint256 tokenId) public view tokenExists(tokenId) returns (string memory) {
        return tokenURI[tokenId];
    }
    
    /// @notice Get tokens owned by an address
    /// @param ownerAddr Address to query
    /// @return Array of token IDs owned by the address
    function tokensOfOwner(address ownerAddr) public view returns (uint256[] memory) {
        uint256 tokenCount = balanceOf[ownerAddr];
        uint256[] memory tokens = new uint256[](tokenCount);
        uint256 index = 0;
        
        for (uint256 i = 1; i < nextTokenId && index < tokenCount; i++) {
            if (ownerOf[i] == ownerAddr) {
                tokens[index] = i;
                index++;
            }
        }
        
        return tokens;
    }
    
    /// @notice Check if contract supports an interface
    /// @param interfaceId Interface ID to check
    /// @return True if interface is supported
    function supportsInterface(bytes4 interfaceId) public pure returns (bool) {
        return
            interfaceId == 0x80ac58cd || // ERC721
            interfaceId == 0x5b5e139f || // ERC721Metadata
            interfaceId == 0x01ffc9a7;   // ERC165
    }
}
```

## Algorand Implementation

```python
"""
Algorand NFT Contract Implementation using Beaker Framework
Implements ARC-3 (NFT Standard) and ARC-19 (Digital Media) standards
"""

from beaker import *
from pyteal import *
from typing import Final

class AlgoNFT(Application):
    """
    Algorand NFT Contract implementing ERC721-like functionality
    Uses Algorand Standard Assets (ASAs) for actual token representation
    """
    
    # Application state schema
    name: Final[ApplicationStateValue] = ApplicationStateValue(
        stack_type=TealType.bytes,
        default=Bytes(""),
        descr="Collection name"
    )
    
    symbol: Final[ApplicationStateValue] = ApplicationStateValue(
        stack_type=TealType.bytes,
        default=Bytes(""),
        descr="Collection symbol"
    )
    
    base_uri: Final[ApplicationStateValue] = ApplicationStateValue(
        stack_type=TealType.bytes,
        default=Bytes(""),
        descr="Base URI for metadata"
    )
    
    owner: Final[ApplicationStateValue] = ApplicationStateValue(
        stack_type=TealType.bytes,
        default=Bytes(""),
        descr="Contract owner address"
    )
    
    total_supply: Final[ApplicationStateValue] = ApplicationStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="Total number of minted tokens"
    )
    
    next_token_id: Final[ApplicationStateValue] = ApplicationStateValue(
        stack_type=TealType.uint64,
        default=Int(1),
        descr="Next token ID to mint"
    )
    
    # Account-level state for balance tracking
    balance_of: Final[AccountStateValue] = AccountStateValue(
        stack_type=TealType.uint64,
        default=Int(0),
        descr="Number of tokens owned by account"
    )
    
    # Box storage for token ownership and metadata
    TOKEN_OWNER_PREFIX = Bytes("owner:")
    TOKEN_URI_PREFIX = Bytes("uri:")
    TOKEN_APPROVED_PREFIX = Bytes("approved:")
    OPERATOR_APPROVAL_PREFIX = Bytes("operator:")

    @create
    def create(self, name: abi.String, symbol: abi.String, base_uri: abi.String) -> Expr:
        """Initialize the NFT contract"""
        return Seq(
            self.name.set(name.get()),
            self.symbol.set(symbol.get()),
            self.base_uri.set(base_uri.get()),
            self.owner.set(Txn.sender()),
            self.total_supply.set(Int(0)),
            self.next_token_id.set(Int(1))
        )

    @external
    def get_name(self, *, output: abi.String) -> Expr:
        """Get collection name"""
        return output.set(self.name.get())

    @external
    def get_symbol(self, *, output: abi.String) -> Expr:
        """Get collection symbol"""
        return output.set(self.symbol.get())

    @external
    def get_total_supply(self, *, output: abi.Uint64) -> Expr:
        """Get total supply of tokens"""
        return output.set(self.total_supply.get())

    @external
    def get_owner(self, *, output: abi.Address) -> Expr:
        """Get contract owner"""
        return output.set(self.owner.get())

    @external
    def balance_of(self, account: abi.Address, *, output: abi.Uint64) -> Expr:
        """Get number of tokens owned by account"""
        return output.set(self.balance_of[account.get()])

    @external
    def owner_of(self, token_id: abi.Uint64, *, output: abi.Address) -> Expr:
        """Get owner of specific token"""
        token_owner_key = Concat(self.TOKEN_OWNER_PREFIX, Itob(token_id.get()))
        
        return Seq(
            Assert(App.box_length(token_owner_key) > Int(0)),  # Token must exist
            owner_bytes := App.box_get(token_owner_key),
            output.set(owner_bytes.value())
        )

    @external
    def get_approved(self, token_id: abi.Uint64, *, output: abi.Address) -> Expr:
        """Get approved address for token"""
        approved_key = Concat(self.TOKEN_APPROVED_PREFIX, Itob(token_id.get()))
        
        return Seq(
            approval_exists := App.box_get(approved_key),
            If(approval_exists.hasValue())
            .Then(output.set(approval_exists.value()))
            .Else(output.set(Global.zero_address()))
        )

    @external
    def is_approved_for_all(
        self, 
        owner: abi.Address, 
        operator: abi.Address, 
        *, 
        output: abi.Bool
    ) -> Expr:
        """Check if operator is approved for all tokens of owner"""
        operator_key = Concat(
            self.OPERATOR_APPROVAL_PREFIX,
            owner.get(),
            operator.get()
        )
        
        approval_exists := App.box_get(operator_key)
        return output.set(approval_exists.hasValue())

    @external
    def mint(self, to: abi.Address, uri: abi.String, *, output: abi.Uint64) -> Expr:
        """Mint a new NFT"""
        token_id = self.next_token_id.get()
        token_owner_key = Concat(self.TOKEN_OWNER_PREFIX, Itob(token_id))
        token_uri_key = Concat(self.TOKEN_URI_PREFIX, Itob(token_id))
        
        return Seq(
            # Only owner can mint
            Assert(Txn.sender() == self.owner.get()),
            
            # Store token owner and URI in box storage
            App.box_put(token_owner_key, to.get()),
            App.box_put(token_uri_key, uri.get()),
            
            # Update state
            self.next_token_id.set(token_id + Int(1)),
            self.total_supply.set(self.total_supply.get() + Int(1)),
            self.balance_of[to.get()].set(self.balance_of[to.get()] + Int(1)),
            
            # Emit transfer event (mint)
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),  # Log transaction
                TxnField.note: Concat(
                    Bytes("Transfer:"),
                    Global.zero_address(),
                    Bytes(":"),
                    to.get(),
                    Bytes(":"),
                    Itob(token_id)
                )
            }),
            
            output.set(token_id)
        )

    @external
    def batch_mint(
        self, 
        to: abi.Address, 
        uris: abi.DynamicArray[abi.String],
        *,
        output: abi.DynamicArray[abi.Uint64]
    ) -> Expr:
        """Mint multiple NFTs to the same address"""
        uri_count = abi.Uint16()
        token_ids = abi.make(abi.DynamicArray[abi.Uint64])
        current_index = ScratchVar(TealType.uint64)
        current_token_id = ScratchVar(TealType.uint64)
        
        return Seq(
            # Only owner can mint
            Assert(Txn.sender() == self.owner.get()),
            
            uris.length(uri_count),
            current_index.store(Int(0)),
            current_token_id.store(self.next_token_id.get()),
            token_ids.set_length(uri_count.get()),
            
            # Mint loop
            While(current_index.load() < uri_count.get()).Do(
                Seq(
                    current_uri := abi.String(),
                    uris[current_index.load()].store_into(current_uri),
                    
                    # Store token data
                    token_owner_key := Concat(
                        self.TOKEN_OWNER_PREFIX, 
                        Itob(current_token_id.load())
                    ),
                    token_uri_key := Concat(
                        self.TOKEN_URI_PREFIX, 
                        Itob(current_token_id.load())
                    ),
                    
                    App.box_put(token_owner_key, to.get()),
                    App.box_put(token_uri_key, current_uri.get()),
                    
                    # Add to result array
                    token_ids[current_index.load()].set(current_token_id.load()),
                    
                    current_token_id.store(current_token_id.load() + Int(1)),
                    current_index.store(current_index.load() + Int(1))
                )
            ),
            
            # Update global state
            self.next_token_id.set(current_token_id.load()),
            self.total_supply.set(self.total_supply.get() + uri_count.get()),
            self.balance_of[to.get()].set(
                self.balance_of[to.get()] + uri_count.get()
            ),
            
            output.set(token_ids)
        )

    @external
    def approve(self, to: abi.Address, token_id: abi.Uint64) -> Expr:
        """Approve another address to transfer specific token"""
        token_owner_key = Concat(self.TOKEN_OWNER_PREFIX, Itob(token_id.get()))
        approved_key = Concat(self.TOKEN_APPROVED_PREFIX, Itob(token_id.get()))
        
        return Seq(
            # Token must exist
            owner_data := App.box_get(token_owner_key),
            Assert(owner_data.hasValue()),
            
            token_owner := owner_data.value(),
            
            # Caller must be owner or approved operator
            Assert(Or(
                Txn.sender() == token_owner,
                self._is_approved_for_all(token_owner, Txn.sender())
            )),
            
            # Set approval
            App.box_put(approved_key, to.get()),
            
            # Emit approval event
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("Approval:"),
                    Txn.sender(),
                    Bytes(":"),
                    to.get(),
                    Bytes(":"),
                    Itob(token_id.get())
                )
            })
        )

    @external
    def set_approval_for_all(self, operator: abi.Address, approved: abi.Bool) -> Expr:
        """Set approval for all tokens"""
        operator_key = Concat(
            self.OPERATOR_APPROVAL_PREFIX,
            Txn.sender(),
            operator.get()
        )
        
        return Seq(
            Assert(Txn.sender() != operator.get()),  # Cannot approve self
            
            If(approved.get())
            .Then(App.box_put(operator_key, Bytes("approved")))
            .Else(App.box_delete(operator_key)),
            
            # Emit approval for all event
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("ApprovalForAll:"),
                    Txn.sender(),
                    Bytes(":"),
                    operator.get(),
                    Bytes(":"),
                    If(approved.get(), Bytes("1"), Bytes("0"))
                )
            })
        )

    @external
    def transfer_from(
        self, 
        from_addr: abi.Address, 
        to: abi.Address, 
        token_id: abi.Uint64
    ) -> Expr:
        """Transfer token from one address to another"""
        token_owner_key = Concat(self.TOKEN_OWNER_PREFIX, Itob(token_id.get()))
        approved_key = Concat(self.TOKEN_APPROVED_PREFIX, Itob(token_id.get()))
        
        return Seq(
            # Get current owner
            owner_data := App.box_get(token_owner_key),
            Assert(owner_data.hasValue()),  # Token must exist
            
            current_owner := owner_data.value(),
            Assert(current_owner == from_addr.get()),  # from must be current owner
            
            # Check authorization
            Assert(Or(
                Txn.sender() == current_owner,  # Owner
                self._is_approved(token_id.get(), Txn.sender()),  # Approved
                self._is_approved_for_all(current_owner, Txn.sender())  # Operator
            )),
            
            # Clear approval
            App.box_delete(approved_key),
            
            # Update ownership
            App.box_put(token_owner_key, to.get()),
            
            # Update balances
            self.balance_of[from_addr.get()].set(
                self.balance_of[from_addr.get()] - Int(1)
            ),
            self.balance_of[to.get()].set(
                self.balance_of[to.get()] + Int(1)
            ),
            
            # Emit transfer event
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("Transfer:"),
                    from_addr.get(),
                    Bytes(":"),
                    to.get(),
                    Bytes(":"),
                    Itob(token_id.get())
                )
            })
        )

    @external
    def burn(self, token_id: abi.Uint64) -> Expr:
        """Burn a token"""
        token_owner_key = Concat(self.TOKEN_OWNER_PREFIX, Itob(token_id.get()))
        token_uri_key = Concat(self.TOKEN_URI_PREFIX, Itob(token_id.get()))
        approved_key = Concat(self.TOKEN_APPROVED_PREFIX, Itob(token_id.get()))
        
        return Seq(
            # Get current owner
            owner_data := App.box_get(token_owner_key),
            Assert(owner_data.hasValue()),  # Token must exist
            
            token_owner := owner_data.value(),
            
            # Only owner or contract owner can burn
            Assert(Or(
                Txn.sender() == token_owner,
                Txn.sender() == self.owner.get()
            )),
            
            # Clear all data
            App.box_delete(token_owner_key),
            App.box_delete(token_uri_key),
            App.box_delete(approved_key),
            
            # Update state
            self.balance_of[token_owner].set(
                self.balance_of[token_owner] - Int(1)
            ),
            self.total_supply.set(self.total_supply.get() - Int(1)),
            
            # Emit burn event (transfer to zero address)
            InnerTxnBuilder.Execute({
                TxnField.type_enum: TxnType.ApplicationCall,
                TxnField.application_id: Int(0),
                TxnField.note: Concat(
                    Bytes("Transfer:"),
                    token_owner,
                    Bytes(":"),
                    Global.zero_address(),
                    Bytes(":"),
                    Itob(token_id.get())
                )
            })
        )

    @external
    def token_uri(self, token_id: abi.Uint64, *, output: abi.String) -> Expr:
        """Get token URI"""
        token_uri_key = Concat(self.TOKEN_URI_PREFIX, Itob(token_id.get()))
        
        return Seq(
            uri_data := App.box_get(token_uri_key),
            Assert(uri_data.hasValue()),  # Token must exist
            output.set(uri_data.value())
        )

    @external
    def set_base_uri(self, new_base_uri: abi.String) -> Expr:
        """Set base URI (owner only)"""
        return Seq(
            Assert(Txn.sender() == self.owner.get()),
            self.base_uri.set(new_base_uri.get())
        )

    @external
    def exists(self, token_id: abi.Uint64, *, output: abi.Bool) -> Expr:
        """Check if token exists"""
        token_owner_key = Concat(self.TOKEN_OWNER_PREFIX, Itob(token_id.get()))
        return output.set(App.box_length(token_owner_key) > Int(0))

    @external
    def transfer_ownership(self, new_owner: abi.Address) -> Expr:
        """Transfer contract ownership"""
        return Seq(
            Assert(Txn.sender() == self.owner.get()),
            self.owner.set(new_owner.get())
        )

    # Internal helper methods
    def _is_approved(self, token_id: Expr, account: Expr) -> Expr:
        """Check if account is approved for specific token"""
        approved_key = Concat(self.TOKEN_APPROVED_PREFIX, Itob(token_id))
        approval_data = App.box_get(approved_key)
        
        return And(
            approval_data.hasValue(),
            approval_data.value() == account
        )

    def _is_approved_for_all(self, owner: Expr, operator: Expr) -> Expr:
        """Check if operator is approved for all tokens of owner"""
        operator_key = Concat(
            self.OPERATOR_APPROVAL_PREFIX,
            owner,
            operator
        )
        
        return App.box_length(operator_key) > Int(0)


# Deployment and interaction example
def deploy_nft_contract():
    """Deploy the NFT contract"""
    from beaker.client import ApplicationClient
    from algosdk.v2client.algod import AlgodClient
    
    # Initialize Algorand client
    algod_client = AlgodClient("", "https://testnet-api.algonode.cloud", headers={"User-Agent": "algosdk"})
    
    # Create application client
    app_client = ApplicationClient(algod_client, AlgoNFT())
    
    # Deploy contract
    app_id, app_addr, txid = app_client.create(
        name="My NFT Collection",
        symbol="MNC", 
        base_uri="https://api.example.com/metadata/"
    )
    
    print(f"Deployed NFT contract with app ID: {app_id}")
    return app_client

def mint_nft(app_client, recipient_address: str, token_uri: str):
    """Mint a new NFT"""
    result = app_client.call(
        AlgoNFT.mint,
        to=recipient_address,
        uri=token_uri
    )
    
    token_id = result.return_value
    print(f"Minted token ID: {token_id}")
    return token_id

if __name__ == "__main__":
    # Example usage
    app_client = deploy_nft_contract()
    token_id = mint_nft(app_client, "RECIPIENT_ADDRESS", "https://api.example.com/metadata/1")
```

## Key Migration Points

### 1. Architecture Paradigm
**Solidity (EVM):**
- Single contract manages all tokens
- Uses mappings for storage
- Event-based logging

**Algorand:**
- Application-based smart contracts using PyTeal/Beaker
- Box storage for dynamic data
- Inner transactions for events
- ABI-based interface system

### 2. Token ID Management
**Solidity:**
```solidity
uint256 public nextTokenId;
mapping(uint256 => address) public ownerOf;
```

**Algorand:**
```python
next_token_id: ApplicationStateValue = ApplicationStateValue(
    stack_type=TealType.uint64,
    default=Int(1)
)

# Box storage with key prefixes
token_owner_key = Concat(TOKEN_OWNER_PREFIX, Itob(token_id))
```

### 3. Storage Structure
**Solidity:**
```solidity
mapping(uint256 => address) public ownerOf;
mapping(address => uint256) public balanceOf;
mapping(uint256 => address) public getApproved;
mapping(address => mapping(address => bool)) public isApprovedForAll;
```

**Algorand:**
```python
# Global state for collection metadata
name: ApplicationStateValue
symbol: ApplicationStateValue
total_supply: ApplicationStateValue

# Account state for balances
balance_of: AccountStateValue

# Box storage for token-specific data
TOKEN_OWNER_PREFIX = Bytes("owner:")
TOKEN_URI_PREFIX = Bytes("uri:")
TOKEN_APPROVED_PREFIX = Bytes("approved:")
OPERATOR_APPROVAL_PREFIX = Bytes("operator:")
```

### 4. Approval Mechanisms
**Solidity:**
```solidity
function approve(address to, uint256 tokenId) public {
    address tokenOwner = ownerOf[tokenId];
    require(msg.sender == tokenOwner || isApprovedForAll[tokenOwner][msg.sender]);
    getApproved[tokenId] = to;
    emit Approval(tokenOwner, to, tokenId);
}
```

**Algorand:**
```python
@external
def approve(self, to: abi.Address, token_id: abi.Uint64) -> Expr:
    token_owner_key = Concat(self.TOKEN_OWNER_PREFIX, Itob(token_id.get()))
    approved_key = Concat(self.TOKEN_APPROVED_PREFIX, Itob(token_id.get()))
    
    return Seq(
        owner_data := App.box_get(token_owner_key),
        Assert(owner_data.hasValue()),
        
        token_owner := owner_data.value(),
        Assert(Or(
            Txn.sender() == token_owner,
            self._is_approved_for_all(token_owner, Txn.sender())
        )),
        
        App.box_put(approved_key, to.get())
    )
```

### 5. Transfer Logic
**Solidity:**
```solidity
function transferFrom(address from, address to, uint256 tokenId) public {
    require(to != address(0));
    require(ownerOf[tokenId] == from);
    require(msg.sender == from || getApproved[tokenId] == msg.sender || isApprovedForAll[from][msg.sender]);
    
    getApproved[tokenId] = address(0);
    ownerOf[tokenId] = to;
    balanceOf[from]--;
    balanceOf[to]++;
    
    emit Transfer(from, to, tokenId);
}
```

**Algorand:**
```python
@external
def transfer_from(self, from_addr: abi.Address, to: abi.Address, token_id: abi.Uint64) -> Expr:
    return Seq(
        # Verify token exists and ownership
        owner_data := App.box_get(token_owner_key),
        Assert(owner_data.hasValue()),
        current_owner := owner_data.value(),
        Assert(current_owner == from_addr.get()),
        
        # Check authorization
        Assert(Or(
            Txn.sender() == current_owner,
            self._is_approved(token_id.get(), Txn.sender()),
            self._is_approved_for_all(current_owner, Txn.sender())
        )),
        
        # Execute transfer
        App.box_delete(approved_key),
        App.box_put(token_owner_key, to.get()),
        
        # Update balances
        self.balance_of[from_addr.get()].set(self.balance_of[from_addr.get()] - Int(1)),
        self.balance_of[to.get()].set(self.balance_of[to.get()] + Int(1))
    )
```

### 6. Metadata Handling
**Solidity:**
```solidity
mapping(uint256 => string) public tokenURI;

function getTokenURI(uint256 tokenId) public view returns (string memory) {
    require(ownerOf[tokenId] != address(0));
    return tokenURI[tokenId];
}
```

**Algorand:**
```python
@external
def token_uri(self, token_id: abi.Uint64, *, output: abi.String) -> Expr:
    token_uri_key = Concat(self.TOKEN_URI_PREFIX, Itob(token_id.get()))
    
    return Seq(
        uri_data := App.box_get(token_uri_key),
        Assert(uri_data.hasValue()),
        output.set(uri_data.value())
    )
```

### 7. Event System
**Solidity:**
```solidity
event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
emit Transfer(from, to, tokenId);
```

**Algorand:**
```python
# Events via inner transactions with notes
InnerTxnBuilder.Execute({
    TxnField.type_enum: TxnType.ApplicationCall,
    TxnField.application_id: Int(0),
    TxnField.note: Concat(
        Bytes("Transfer:"),
        from_addr.get(),
        Bytes(":"),
        to.get(),
        Bytes(":"),
        Itob(token_id.get())
    )
})
```

## Migration Steps

### Step 1: Set Up Algorand Development Environment
1. Install Python 3.8+ and pip
2. Install PyTeal and Beaker framework:
   ```bash
   pip install pyteal beaker-pyteal algosdk
   ```
3. Set up Algorand Sandbox or connect to TestNet/MainNet
4. Configure wallet and funding for deployment

### Step 2: Design Application Architecture
1. Define application state schema (global and local)
2. Plan box storage structure for dynamic data
3. Determine which data goes in global state vs. box storage
4. Design ABI interface for all external methods

### Step 3: Implement Core NFT Functions
1. Create Beaker `Application` class with state variables
2. Implement constructor (`@create` method)
3. Add basic getters (name, symbol, total_supply)
4. Implement ownership tracking with box storage

### Step 4: Add Token Operations
1. Implement minting with proper authorization
2. Add transfer logic with approval checks  
3. Implement approval mechanisms (single token and operator)
4. Add burning functionality with state cleanup

### Step 5: Handle Metadata and Events
1. Implement token URI storage and retrieval
2. Add inner transactions for event logging
3. Implement batch operations for efficiency
4. Add token enumeration functions if needed

### Step 6: Deploy and Test
1. Write deployment scripts using ApplicationClient
2. Test all functions with various scenarios
3. Verify box storage operations work correctly
4. Test event emission and parsing

## Common Patterns

### Authorization Checks
```python
def _is_authorized_for_token(self, token_id: Expr, caller: Expr) -> Expr:
    """Check if caller can operate on token"""
    token_owner_key = Concat(self.TOKEN_OWNER_PREFIX, Itob(token_id))
    
    return Seq(
        owner_data := App.box_get(token_owner_key),
        If(owner_data.hasValue())
        .Then(
            token_owner := owner_data.value(),
            Return(Or(
                caller == token_owner,
                self._is_approved(token_id, caller),
                self._is_approved_for_all(token_owner, caller)
            ))
        )
        .Else(Return(Int(0)))  # Token doesn't exist
    )
```

### Safe Box Storage Operations
```python
def _safe_box_get(self, key: Expr) -> Expr:
    """Safely get box value with existence check"""
    return Seq(
        box_data := App.box_get(key),
        Assert(box_data.hasValue()),  # Ensure box exists
        Return(box_data.value())
    )

def _update_balance(self, account: Expr, delta: Expr) -> Expr:
    """Safely update account balance"""
    current_balance = self.balance_of[account]
    return self.balance_of[account].set(current_balance + delta)
```

### Batch Operations with Loops
```python
@external
def batch_operation(self, data: abi.DynamicArray[abi.String]) -> Expr:
    """Example batch operation with loop"""
    count = abi.Uint16()
    index = ScratchVar(TealType.uint64)
    
    return Seq(
        data.length(count),
        index.store(Int(0)),
        
        While(index.load() < count.get()).Do(
            Seq(
                current_item := abi.String(),
                data[index.load()].store_into(current_item),
                
                # Process current_item here
                
                index.store(index.load() + Int(1))
            )
        )
    )
```

### Event Logging Pattern
```python
def _emit_event(self, event_type: Expr, data: Expr) -> Expr:
    """Standard event emission pattern"""
    return InnerTxnBuilder.Execute({
        TxnField.type_enum: TxnType.ApplicationCall,
        TxnField.application_id: Int(0),
        TxnField.note: Concat(event_type, Bytes(":"), data),
        TxnField.fee: Int(0)  # Inner transactions don't require fees
    })
```

## Best Practices

### 1. Storage Management
**Global State:**
- Use for collection-level metadata (name, symbol, owner)
- Keep to minimum due to 64 key limit
- Prefer `uint64` over `bytes` when possible for efficiency

**Account State:**
- Use for per-account data (balance)
- 16 key limit per account
- Automatically cleaned up when account closes out

**Box Storage:**
- Use for dynamic, token-specific data
- Efficient for large datasets
- Requires explicit cleanup when deleting

### 2. Transaction Cost Optimization
```python
# Minimize box operations in single transaction
@external
def efficient_transfer(self, to: abi.Address, token_id: abi.Uint64) -> Expr:
    token_owner_key = Concat(self.TOKEN_OWNER_PREFIX, Itob(token_id.get()))
    
    return Seq(
        # Single box read
        owner_data := App.box_get(token_owner_key),
        Assert(owner_data.hasValue()),
        current_owner := owner_data.value(),
        
        # Authorization check
        Assert(Txn.sender() == current_owner),
        
        # Single box write
        App.box_put(token_owner_key, to.get()),
        
        # Batch balance updates
        self.balance_of[current_owner].set(self.balance_of[current_owner] - Int(1)),
        self.balance_of[to.get()].set(self.balance_of[to.get()] + Int(1))
    )
```

### 3. Error Handling and Validation
```python
@external
def robust_function(self, param: abi.Uint64) -> Expr:
    return Seq(
        # Input validation
        Assert(param.get() > Int(0)),
        Assert(param.get() <= Int(1000000)),
        
        # State validation
        Assert(Txn.sender() == self.owner.get()),
        
        # Operation with existence check
        data := App.box_get(some_key),
        Assert(data.hasValue()),
        
        # Safe arithmetic
        new_value := data.value() + param.get(),
        Assert(new_value >= data.value()),  # Overflow check
        
        # Update state
        App.box_put(some_key, Itob(new_value))
    )
```

### 4. ARC Standard Compliance
- Follow ARC-3 for basic NFT functionality
- Implement ARC-19 for digital media metadata
- Use standardized method names and return types
- Include proper metadata in token URIs

### 5. Security Considerations
```python
# Always verify sender authorization
Assert(Or(
    Txn.sender() == self.owner.get(),
    self._is_authorized_for_token(token_id, Txn.sender())
))

# Validate all inputs
Assert(to.get() != Global.zero_address())
Assert(token_id.get() > Int(0))

# Prevent reentrancy with state checks
Assert(self.token_owner.contains(token_id))

# Clean up approvals on transfer
App.box_delete(approval_key)
```

### 6. Gas Efficiency Tips
- Minimize the number of box operations per transaction
- Use scratch variables for intermediate calculations
- Batch related operations together
- Prefer global/local state over box storage when possible
- Use appropriate data types (`uint64` vs `bytes`)

### 7. Deployment Best Practices
```python
def deploy_with_proper_config():
    # Set appropriate schema limits
    app_spec = AlgoNFT().build()
    app_spec.global_schema.num_byte_slices = 4  # name, symbol, base_uri, owner
    app_spec.global_schema.num_uints = 2        # total_supply, next_token_id
    app_spec.local_schema.num_uints = 1         # balance_of
    
    # Configure box storage
    app_spec.box_schema = {
        "owner:*": 32,      # Address length
        "uri:*": 256,       # Max URI length
        "approved:*": 32,   # Address length
        "operator:*": 1     # Boolean flag
    }
    
    return app_spec
```

This migration demonstrates how Solidity's ERC721 implementation translates to Algorand's application-based approach, leveraging PyTeal/Beaker for more efficient and cost-effective NFT operations while maintaining ERC721 compatibility through standardized interfaces.
use crate::contract_matcher::{ContractMatcher, ContractPair};
use crate::rag_system::RAGSystem;
use std::collections::HashMap;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrainingPair {
    pub solidity_content: String,
    pub algorand_content: String,
    pub contract_type: String,
    pub description: String,
    pub migration_notes: String,
    pub combined_content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmbeddingResult {
    pub success: bool,
    pub processed_pairs: usize,
    pub document_ids: Vec<String>,
    pub errors: Vec<String>,
}

pub struct TrainingEmbedder {
    pub contract_matcher: ContractMatcher,
    pub rag_system: std::sync::Arc<RAGSystem>,
}

impl TrainingEmbedder {
    pub fn new(
        solidity_path: String,
        algorand_path: String,
        rag_system: std::sync::Arc<RAGSystem>,
    ) -> Self {
        Self {
            contract_matcher: ContractMatcher::new(solidity_path, algorand_path),
            rag_system,
        }
    }

    pub async fn embed_contract_pairs(&self) -> Result<EmbeddingResult, String> {
        println!("Starting contract pair embedding process...");
        
        // Find contract pairs
        let match_result = self.contract_matcher.find_contract_pairs()?;
        println!("Found {} contract pairs", match_result.pairs.len());

        let mut document_ids = Vec::new();
        let mut errors = Vec::new();
        let mut processed_pairs = 0;

        for pair in match_result.pairs {
            match self.create_training_pair(&pair).await {
                Ok(training_pair) => {
                    match self.embed_training_pair(training_pair).await {
                        Ok(doc_id) => {
                            document_ids.push(doc_id);
                            processed_pairs += 1;
                            println!("Successfully embedded: {}", pair.contract_type);
                        }
                        Err(e) => {
                            let error_msg = format!("Failed to embed {}: {}", pair.contract_type, e);
                            errors.push(error_msg);
                            println!("Error embedding {}: {}", pair.contract_type, e);
                        }
                    }
                }
                Err(e) => {
                    let error_msg = format!("Failed to create training pair for {}: {}", pair.contract_type, e);
                    errors.push(error_msg);
                    println!("Error creating training pair for {}: {}", pair.contract_type, e);
                }
            }
        }

        Ok(EmbeddingResult {
            success: errors.is_empty(),
            processed_pairs,
            document_ids,
            errors,
        })
    }

    async fn create_training_pair(&self, pair: &ContractPair) -> Result<TrainingPair, String> {
        let migration_notes = self.generate_migration_notes(&pair.contract_type);
        let combined_content = self.create_combined_content(pair, &migration_notes);

        Ok(TrainingPair {
            solidity_content: pair.solidity_content.clone(),
            algorand_content: pair.algo_content.clone(),
            contract_type: pair.contract_type.clone(),
            description: pair.description.clone(),
            migration_notes,
            combined_content,
        })
    }

    async fn embed_training_pair(&self, training_pair: TrainingPair) -> Result<String, String> {
        let mut metadata = HashMap::new();
        metadata.insert("contract_type".to_string(), training_pair.contract_type.clone());
        metadata.insert("source".to_string(), "solidity_algorand_training".to_string());
        metadata.insert("type".to_string(), "contract_migration_pair".to_string());
        metadata.insert("description".to_string(), training_pair.description.clone());

        self.rag_system
            .add_document(&training_pair.combined_content, metadata)
            .await
            .map_err(|e| format!("Failed to add document to RAG system: {}", e))
    }

    fn generate_migration_notes(&self, contract_type: &str) -> String {
        Self::generate_migration_notes_static(contract_type)
    }

    pub fn generate_migration_notes_static(contract_type: &str) -> String {
        match contract_type {
            "SimpleERC20" => {
                r#"
## Migration Notes: Solidity ERC20 to Algorand ASA

### Key Differences:
1. **Token Standard**: Solidity ERC20 becomes Algorand Standard Asset (ASA)
2. **Storage**: Solidity mappings are replaced with global and local state in Algorand
3. **Error Handling**: Solidity `require()` statements become PyTeal `Assert()` or conditional logic
4. **Events**: Solidity events become transaction logs and inner transactions
5. **Functions**: Solidity functions become application call methods

### Migration Steps:
1. Create ASA instead of custom token contract for basic functionality
2. For advanced features, use PyTeal smart contract with application state
3. Replace `mapping(address => uint256)` with local state storage
4. Convert `require()` statements to `Assert()` conditions
5. Use `Txn.sender()` instead of `msg.sender`
6. Emit logs through inner transactions

### Common Patterns:
- Solidity: `require(condition, "error message");`
- Algorand: `Assert(condition)`

- Solidity: `msg.sender`
- Algorand: `Txn.sender()`

- Solidity: `balances[owner]`
- Algorand: `App.localGet(owner, Bytes("balance"))`

### ASA vs Smart Contract:
- **Simple ERC20**: Use Algorand Standard Asset (ASA)
- **Complex ERC20**: Use PyTeal smart contract with state management
"#.to_string()
            }
            "Flipper" => {
                r#"
## Migration Notes: Solidity Flipper to Algorand Smart Contract

### Key Differences:
1. **Storage**: Solidity state variables become global state in Algorand
2. **State Access**: Direct variable access becomes `App.globalGet()`/`App.globalPut()`
3. **Function Calls**: Public functions become application call methods
4. **Data Types**: Boolean values stored as integers (0/1) in Algorand

### Migration Steps:
1. Replace state variables with global state keys
2. Convert functions to application call handlers
3. Use `App.globalGet()` and `App.globalPut()` for state management
4. Handle boolean as integer values (0 = false, 1 = true)

### Pattern Comparison:
- Solidity: `bool public value;`
- Algorand: `App.globalGet(Bytes("value"))` (stored as Int)

- Solidity: `function flip() public { value = !value; }`
- Algorand: `App.globalPut(Bytes("value"), Not(App.globalGet(Bytes("value"))))`

### PyTeal Example:
```python
from pyteal import *

def approval_program():
    return Cond(
        [Txn.application_call() == OnCall.NoOp, flip_value()],
        [Txn.application_call() == OnCall.OptIn, Approve()],
    )

def flip_value():
    return Seq([
        App.globalPut(Bytes("value"), Not(App.globalGet(Bytes("value")))),
        Approve()
    ])
```
"#.to_string()
            }
            "Counter" => {
                r#"
## Migration Notes: Solidity Counter to Algorand Counter

### Key Differences:
1. **Storage**: Solidity `uint256` becomes global state integer in Algorand
2. **Overflow Protection**: Algorand has built-in integer overflow protection
3. **Access Control**: Implemented through transaction sender checks
4. **State Management**: Global state for contract-wide counters

### Migration Steps:
1. Replace counter variable with global state key
2. Use `App.globalGet()` and `App.globalPut()` for counter operations
3. Add transaction sender validation for access control
4. Handle initialization in deployment

### Pattern Comparison:
- Solidity: `uint256 public count;`
- Algorand: `App.globalGet(Bytes("count"))`

- Solidity: `count++;`
- Algorand: `App.globalPut(Bytes("count"), App.globalGet(Bytes("count")) + Int(1))`

### PyTeal Example:
```python
def increment():
    return Seq([
        App.globalPut(
            Bytes("count"), 
            App.globalGet(Bytes("count")) + Int(1)
        ),
        Approve()
    ])
```
"#.to_string()
            }
            "SimpleNFT" => {
                r#"
## Migration Notes: Solidity ERC721 to Algorand NFT

### Key Differences:
1. **NFT Standard**: Solidity ERC721 becomes ARC-3/ARC-69 NFT on Algorand
2. **Token Storage**: Individual ASAs for each NFT instead of contract storage
3. **Metadata**: IPFS links stored in ASA metadata fields
4. **Ownership**: Native ASA ownership instead of mapping-based ownership

### Migration Steps:
1. Create unique ASA for each NFT token
2. Use ASA metadata fields for NFT properties
3. Implement minting through ASA creation transactions
4. Transfer ownership through ASA transfer transactions
5. Store collection info in smart contract global state

### Pattern Comparison:
- Solidity: `mapping(uint256 => address) private _owners;`
- Algorand: Native ASA ownership tracking

- Solidity: `function mint(address to, uint256 tokenId)`
- Algorand: Create new ASA and transfer to recipient

### Algorand NFT Patterns:
- **Single NFT**: One ASA with total supply = 1
- **Collection**: Smart contract manages ASA creation
- **Metadata**: Stored in ASA configuration or IPFS

### PyTeal Example:
```python
def mint_nft():
    return Seq([
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetConfig,
            TxnField.config_asset_total: Int(1),
            TxnField.config_asset_decimals: Int(0),
            TxnField.config_asset_unit_name: Bytes("NFT"),
            TxnField.config_asset_name: App.globalGet(Bytes("collection_name")),
        }),
        InnerTxnBuilder.Submit(),
        Approve()
    ])
```
"#.to_string()
            }
            _ => format!(
                r#"
## Migration Notes: {} Contract

### General Migration Guidelines:
1. **Storage**: Convert Solidity storage variables to Algorand global/local state
2. **Functions**: Convert public functions to application call methods
3. **Error Handling**: Replace `require()` with `Assert()` conditions
4. **Events**: Use transaction logs and inner transactions for events
5. **Access Control**: Use `Txn.sender()` instead of `msg.sender`

### Common Patterns:
- Storage: `App.globalGet(Bytes("key"))` for global state
- Local Storage: `App.localGet(account, Bytes("key"))` for user-specific data
- Functions: Application call handlers with conditional logic
- Events: Log data through transaction notes or inner transactions

### PyTeal Structure:
```python
def approval_program():
    return Cond(
        [Txn.application_call() == OnCall.NoOp, handle_method_call()],
        [Txn.application_call() == OnCall.OptIn, Approve()],
        [Txn.application_call() == OnCall.CloseOut, Approve()],
    )
```
"#, contract_type
            )
        }
    }

    fn create_combined_content(&self, pair: &ContractPair, migration_notes: &str) -> String {
        Self::create_combined_content_static(pair, migration_notes)
    }

    pub fn create_combined_content_static(pair: &ContractPair, migration_notes: &str) -> String {
        format!(
            r#"# {contract_type} Implementation: Solidity vs Algorand

## Overview
{description}

## Solidity Implementation

```solidity
{solidity_code}
```

## Algorand Implementation

```python
{algorand_code}
```

{migration_notes}

## Usage Examples

### Solidity Usage:
```solidity
// Deploy contract
{contract_type} contract = new {contract_type}();

// Basic interactions depend on contract type
```

### Algorand Usage:
```python
# Deploy smart contract
app_id = algod_client.application_create(...)

# Call contract method
algod_client.application_call(app_id, method_args)
```

## Key Takeaways

1. **Architecture**: Algorand uses account-based model vs Ethereum's contract-based model
2. **State Management**: Global and local state instead of contract storage
3. **Transaction Model**: Atomic transfers and application calls
4. **Performance**: Lower fees and faster finality than Ethereum

## Common Questions

**Q: How do I migrate from Solidity to Algorand?**
A: Focus on converting storage patterns, function calls to application methods, and leveraging ASAs for tokens.

**Q: Are there any performance differences?**
A: Algorand offers faster finality (4-5 seconds) and lower transaction fees compared to Ethereum.

**Q: Can I use existing Solidity libraries?**
A: No, you need to implement equivalent functionality using PyTeal or use Algorand-specific libraries.

**Q: What's the equivalent of ERC tokens?**
A: Use Algorand Standard Assets (ASAs) for most token functionality, with smart contracts for complex logic.
"#,
            contract_type = pair.contract_type,
            description = pair.description,
            solidity_code = pair.solidity_content,
            algorand_code = pair.algo_content,
            migration_notes = migration_notes
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_generate_migration_notes() {
        // Test without RAGSystem dependency since we only test migration notes
        let notes = TrainingEmbedder::generate_migration_notes_static("SimpleERC20");
        assert!(notes.contains("Migration Notes"));
        assert!(notes.contains("ASA"));
        assert!(notes.contains("Algorand"));

        let flipper_notes = TrainingEmbedder::generate_migration_notes_static("Flipper");
        assert!(flipper_notes.contains("Flipper"));
        assert!(flipper_notes.contains("PyTeal"));
    }

    #[test]
    fn test_create_combined_content_format() {
        // Test the format of combined content without RAGSystem dependency
        let pair = ContractPair {
            solidity_path: "test.sol".to_string(),
            algo_path: "test.py".to_string(),
            contract_type: "TestContract".to_string(),
            description: "Test contract".to_string(),
            solidity_content: "pragma solidity ^0.8.0;\ncontract Test {}".to_string(),
            algo_content: "from pyteal import *\n\ndef approval_program():\n    return Approve()".to_string(),
        };

        let migration_notes = "Test migration notes";
        let combined = TrainingEmbedder::create_combined_content_static(&pair, migration_notes);

        assert!(combined.contains("TestContract"));
        assert!(combined.contains("```solidity"));
        assert!(combined.contains("```python"));
        assert!(combined.contains("Test migration notes"));
    }
}
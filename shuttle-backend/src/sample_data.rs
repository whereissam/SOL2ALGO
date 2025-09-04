use crate::rag_system::RAGSystem;
use std::collections::HashMap;
use tracing::info;

pub async fn populate_sample_data(rag_system: &RAGSystem) -> Result<(), anyhow::Error> {
    info!("Populating RAG system with Algorand smart contract examples...");
    
    let sample_documents = vec![
        (
            r#"
# Simple ASA Token Creation in Algorand
from algosdk import *
from algosdk.v2client import algod
from pyteal import *

def create_asa(algod_client, creator_address, creator_private_key):
    """
    Create a basic Algorand Standard Asset (ASA)
    """
    params = algod_client.suggested_params()
    
    # ASA creation transaction
    txn = AssetConfigTxn(
        sender=creator_address,
        sp=params,
        total=1000000,  # Total supply
        default_frozen=False,
        unit_name="ALG",
        asset_name="Algorand Token",
        manager=creator_address,
        reserve=creator_address,
        freeze=creator_address,
        clawback=creator_address,
        url="https://example.com",
        decimals=2
    )
    
    # Sign and submit transaction
    signed_txn = txn.sign(creator_private_key)
    txid = algod_client.send_transaction(signed_txn)
    
    # Wait for confirmation
    wait_for_confirmation(algod_client, txid)
    
    # Get asset ID
    ptx = algod_client.pending_transaction_info(txid)
    asset_id = ptx["asset-index"]
    
    return asset_id

def transfer_asa(algod_client, sender_address, sender_private_key, receiver_address, asset_id, amount):
    """
    Transfer ASA tokens between accounts
    """
    params = algod_client.suggested_params()
    
    # Asset transfer transaction
    txn = AssetTransferTxn(
        sender=sender_address,
        sp=params,
        receiver=receiver_address,
        amt=amount,
        index=asset_id
    )
    
    # Sign and submit
    signed_txn = txn.sign(sender_private_key)
    txid = algod_client.send_transaction(signed_txn)
    
    return wait_for_confirmation(algod_client, txid)
"#.to_string(),
            HashMap::from([
                ("category".to_string(), "asa_token".to_string()),
                ("topic".to_string(), "algorand_smart_contracts".to_string()),
                ("file_path".to_string(), "algorand-examples/asa_token.py".to_string()),
                ("language".to_string(), "python".to_string()),
                ("contract_type".to_string(), "token".to_string()),
            ])
        ),
        (
            r#"
# Simple State Contract in PyTeal (Algorand)
from pyteal import *

def approval_program():
    """
    Simple state contract that stores a boolean value
    Similar to Solidity Flipper contract
    """
    
    # Global state key for the boolean value
    value_key = Bytes("value")
    
    # Initialize the contract
    on_creation = Seq([
        App.globalPut(value_key, Int(0)),  # 0 = false, 1 = true
        Approve()
    ])
    
    # Flip the boolean value
    on_flip = Seq([
        App.globalPut(
            value_key, 
            Not(App.globalGet(value_key))
        ),
        Approve()
    ])
    
    # Get the current value
    on_get = Return(App.globalGet(value_key))
    
    # Main program logic
    program = Cond(
        [Txn.application_id() == Int(0), on_creation],
        [Txn.on_completion() == OnCall.NoOp, 
         Cond(
             [Txn.application_args[0] == Bytes("flip"), on_flip],
             [Txn.application_args[0] == Bytes("get"), on_get]
         )],
        [Txn.on_completion() == OnCall.OptIn, Approve()],
        [Txn.on_completion() == OnCall.CloseOut, Approve()],
        [Txn.on_completion() == OnCall.UpdateApplication, Reject()],
        [Txn.on_completion() == OnCall.DeleteApplication, Reject()]
    )
    
    return program

def clear_state_program():
    """
    Clear state program (always approve)
    """
    return Approve()

# Usage example:
def deploy_flipper_contract(algod_client, sender_address, sender_private_key):
    """
    Deploy the flipper contract to Algorand
    """
    # Compile PyTeal programs
    approval_program_compiled = compileTeal(approval_program(), mode=Mode.Application, version=6)
    clear_program_compiled = compileTeal(clear_state_program(), mode=Mode.Application, version=6)
    
    # Get suggested parameters
    params = algod_client.suggested_params()
    
    # Create application transaction
    txn = ApplicationCreateTxn(
        sender=sender_address,
        sp=params,
        on_complete=OnCall.NoOp,
        approval_program=approval_program_compiled,
        clear_program=clear_program_compiled,
        global_schema=StateSchema(num_uints=1, num_byte_slices=0),
        local_schema=StateSchema(num_uints=0, num_byte_slices=0)
    )
    
    # Sign and send
    signed_txn = txn.sign(sender_private_key)
    tx_id = algod_client.send_transaction(signed_txn)
    
    return wait_for_confirmation(algod_client, tx_id)
"#.to_string(),
            HashMap::from([
                ("category".to_string(), "flipper".to_string()),
                ("topic".to_string(), "algorand_smart_contracts".to_string()),
                ("file_path".to_string(), "algorand-examples/flipper.py".to_string()),
                ("language".to_string(), "python".to_string()),
                ("contract_type".to_string(), "basic".to_string()),
            ])
        ),
        (
            r#"
# Counter Contract in PyTeal (Algorand)
from pyteal import *

def approval_program():
    """
    Counter contract that increments/decrements a value
    Includes access control for the owner
    """
    
    # Global state keys
    counter_key = Bytes("counter")
    owner_key = Bytes("owner")
    
    # Initialize the contract
    on_creation = Seq([
        App.globalPut(counter_key, Int(0)),
        App.globalPut(owner_key, Txn.sender()),
        Approve()
    ])
    
    # Increment counter (only owner)
    on_increment = Seq([
        Assert(App.globalGet(owner_key) == Txn.sender()),  # Only owner
        App.globalPut(
            counter_key, 
            App.globalGet(counter_key) + Int(1)
        ),
        Approve()
    ])
    
    # Decrement counter (only owner) 
    on_decrement = Seq([
        Assert(App.globalGet(owner_key) == Txn.sender()),  # Only owner
        Assert(App.globalGet(counter_key) > Int(0)),       # Prevent underflow
        App.globalPut(
            counter_key, 
            App.globalGet(counter_key) - Int(1)
        ),
        Approve()
    ])
    
    # Get current counter value (anyone can read)
    on_get = Return(App.globalGet(counter_key))
    
    # Main program logic
    program = Cond(
        [Txn.application_id() == Int(0), on_creation],
        [Txn.on_completion() == OnCall.NoOp, 
         Cond(
             [Txn.application_args[0] == Bytes("increment"), on_increment],
             [Txn.application_args[0] == Bytes("decrement"), on_decrement],
             [Txn.application_args[0] == Bytes("get"), on_get]
         )],
        [Txn.on_completion() == OnCall.OptIn, Approve()],
        [Txn.on_completion() == OnCall.CloseOut, Approve()],
        [Txn.on_completion() == OnCall.UpdateApplication, 
         Assert(App.globalGet(owner_key) == Txn.sender())],
        [Txn.on_completion() == OnCall.DeleteApplication,
         Assert(App.globalGet(owner_key) == Txn.sender())]
    )
    
    return program

def clear_state_program():
    """
    Clear state program
    """
    return Approve()

# Usage functions
def call_counter_method(algod_client, sender_address, sender_private_key, app_id, method):
    """
    Call a method on the counter contract
    """
    params = algod_client.suggested_params()
    
    txn = ApplicationCallTxn(
        sender=sender_address,
        sp=params,
        index=app_id,
        on_complete=OnCall.NoOp,
        app_args=[method]
    )
    
    signed_txn = txn.sign(sender_private_key)
    tx_id = algod_client.send_transaction(signed_txn)
    
    return wait_for_confirmation(algod_client, tx_id)
"#.to_string(),
            HashMap::from([
                ("category".to_string(), "counter".to_string()),
                ("topic".to_string(), "algorand_smart_contracts".to_string()),
                ("file_path".to_string(), "algorand-examples/counter.py".to_string()),
                ("language".to_string(), "python".to_string()),
                ("contract_type".to_string(), "counter".to_string()),
            ])
        ),
        (
            r#"
# NFT Collection Contract in PyTeal (Algorand)
from pyteal import *

def approval_program():
    """
    NFT Collection contract using ASAs
    Manages creation and metadata of NFTs
    """
    
    # Global state keys
    owner_key = Bytes("owner")
    collection_name_key = Bytes("collection_name")
    base_uri_key = Bytes("base_uri")
    next_token_id_key = Bytes("next_token_id")
    
    # Initialize the contract
    on_creation = Seq([
        App.globalPut(owner_key, Txn.sender()),
        App.globalPut(collection_name_key, Txn.application_args[0]),
        App.globalPut(base_uri_key, Txn.application_args[1]),
        App.globalPut(next_token_id_key, Int(1)),
        Approve()
    ])
    
    # Mint new NFT (creates new ASA)
    on_mint_nft = Seq([
        Assert(App.globalGet(owner_key) == Txn.sender()),  # Only owner can mint
        
        # Create inner transaction for ASA creation
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.AssetConfig,
            TxnField.config_asset_total: Int(1),  # NFT has supply of 1
            TxnField.config_asset_decimals: Int(0),
            TxnField.config_asset_unit_name: Bytes("NFT"),
            TxnField.config_asset_name: Concat(
                App.globalGet(collection_name_key),
                Bytes(" #"),
                Itob(App.globalGet(next_token_id_key))
            ),
            TxnField.config_asset_url: Concat(
                App.globalGet(base_uri_key),
                Itob(App.globalGet(next_token_id_key))
            ),
            TxnField.config_asset_manager: App.globalGet(owner_key),
            TxnField.config_asset_reserve: App.globalGet(owner_key),
        }),
        InnerTxnBuilder.Submit(),
        
        # Transfer NFT to recipient if specified
        If(Len(Txn.application_args) > Int(1),
            Seq([
                InnerTxnBuilder.Begin(),
                InnerTxnBuilder.SetFields({
                    TxnField.type_enum: TxnType.AssetTransfer,
                    TxnField.xfer_asset: InnerTxn.created_asset_id(),
                    TxnField.asset_receiver: Txn.accounts[1],  # Recipient address
                    TxnField.asset_amount: Int(1)
                }),
                InnerTxnBuilder.Submit()
            ])
        ),
        
        # Increment next token ID
        App.globalPut(
            next_token_id_key,
            App.globalGet(next_token_id_key) + Int(1)
        ),
        
        Approve()
    ])
    
    # Get collection info
    on_get_info = Seq([
        # Return collection name and next token ID
        Log(Concat(
            Bytes("collection:"),
            App.globalGet(collection_name_key),
            Bytes(",next_id:"),
            Itob(App.globalGet(next_token_id_key))
        )),
        Approve()
    ])
    
    # Main program logic
    program = Cond(
        [Txn.application_id() == Int(0), on_creation],
        [Txn.on_completion() == OnCall.NoOp, 
         Cond(
             [Txn.application_args[0] == Bytes("mint"), on_mint_nft],
             [Txn.application_args[0] == Bytes("info"), on_get_info]
         )],
        [Txn.on_completion() == OnCall.OptIn, Approve()],
        [Txn.on_completion() == OnCall.CloseOut, Approve()],
        [Txn.on_completion() == OnCall.UpdateApplication, 
         Assert(App.globalGet(owner_key) == Txn.sender())],
        [Txn.on_completion() == OnCall.DeleteApplication,
         Assert(App.globalGet(owner_key) == Txn.sender())]
    )
    
    return program

def clear_state_program():
    return Approve()

# Usage example
def mint_nft(algod_client, sender_address, sender_private_key, app_id, recipient_address=None):
    """
    Mint a new NFT from the collection
    """
    params = algod_client.suggested_params()
    
    app_args = [b"mint"]
    accounts = []
    
    if recipient_address:
        accounts = [recipient_address]
    
    txn = ApplicationCallTxn(
        sender=sender_address,
        sp=params,
        index=app_id,
        on_complete=OnCall.NoOp,
        app_args=app_args,
        accounts=accounts
    )
    
    signed_txn = txn.sign(sender_private_key)
    tx_id = algod_client.send_transaction(signed_txn)
    
    return wait_for_confirmation(algod_client, tx_id)
"#.to_string(),
            HashMap::from([
                ("category".to_string(), "nft".to_string()),
                ("topic".to_string(), "algorand_smart_contracts".to_string()),
                ("file_path".to_string(), "algorand-examples/nft_collection.py".to_string()),
                ("language".to_string(), "python".to_string()),
                ("contract_type".to_string(), "nft".to_string()),
            ])
        ),
        (
            r#"
# Multisig Wallet Contract in PyTeal (Algorand)
from pyteal import *

def approval_program():
    """
    Multisig wallet contract requiring multiple signatures for transactions
    """
    
    # Global state keys
    required_key = Bytes("required")  # Required number of signatures
    owner_count_key = Bytes("owner_count")
    transaction_count_key = Bytes("tx_count")
    
    # Local state keys (for each owner)
    is_owner_key = Bytes("is_owner")
    
    # Initialize the contract
    on_creation = Seq([
        Assert(Len(Txn.application_args) >= Int(2)),  # required + at least 1 owner
        App.globalPut(required_key, Btoi(Txn.application_args[0])),
        App.globalPut(owner_count_key, Len(Txn.accounts)),
        App.globalPut(transaction_count_key, Int(0)),
        Assert(App.globalGet(required_key) <= App.globalGet(owner_count_key)),
        Assert(App.globalGet(required_key) > Int(0)),
        Approve()
    ])
    
    # Owner opts in to be part of multisig
    on_opt_in = Seq([
        App.localPut(Txn.sender(), is_owner_key, Int(1)),
        Approve()
    ])
    
    # Submit transaction proposal
    on_submit_transaction = Seq([
        Assert(App.localGet(Txn.sender(), is_owner_key) == Int(1)),  # Only owners
        
        # Store transaction details in global state
        # In real implementation, would store in boxes or external storage
        App.globalPut(
            Concat(Bytes("tx_"), Itob(App.globalGet(transaction_count_key))),
            Concat(
                Txn.application_args[1],  # recipient
                Bytes(","),
                Txn.application_args[2],  # amount
                Bytes(","),
                Txn.application_args[3]   # description
            )
        ),
        
        # Initialize confirmation count to 0
        App.globalPut(
            Concat(Bytes("confirms_"), Itob(App.globalGet(transaction_count_key))),
            Int(0)
        ),
        
        # Increment transaction counter
        App.globalPut(
            transaction_count_key,
            App.globalGet(transaction_count_key) + Int(1)
        ),
        
        Approve()
    ])
    
    # Confirm a transaction
    on_confirm_transaction = Seq([
        Assert(App.localGet(Txn.sender(), is_owner_key) == Int(1)),  # Only owners
        
        # Get transaction ID from args
        App.globalPut(
            Concat(Bytes("confirms_"), Txn.application_args[1]),
            App.globalGet(Concat(Bytes("confirms_"), Txn.application_args[1])) + Int(1)
        ),
        
        Approve()
    ])
    
    # Execute transaction if enough confirmations
    on_execute_transaction = Seq([
        Assert(App.localGet(Txn.sender(), is_owner_key) == Int(1)),  # Only owners
        
        # Check if enough confirmations
        Assert(
            App.globalGet(Concat(Bytes("confirms_"), Txn.application_args[1])) 
            >= App.globalGet(required_key)
        ),
        
        # Execute payment (simplified - in real implementation would parse stored data)
        InnerTxnBuilder.Begin(),
        InnerTxnBuilder.SetFields({
            TxnField.type_enum: TxnType.Payment,
            TxnField.receiver: Txn.accounts[1],  # recipient
            TxnField.amount: Btoi(Txn.application_args[2])  # amount
        }),
        InnerTxnBuilder.Submit(),
        
        Approve()
    ])
    
    # Main program logic
    program = Cond(
        [Txn.application_id() == Int(0), on_creation],
        [Txn.on_completion() == OnCall.OptIn, on_opt_in],
        [Txn.on_completion() == OnCall.NoOp, 
         Cond(
             [Txn.application_args[0] == Bytes("submit"), on_submit_transaction],
             [Txn.application_args[0] == Bytes("confirm"), on_confirm_transaction],
             [Txn.application_args[0] == Bytes("execute"), on_execute_transaction]
         )],
        [Txn.on_completion() == OnCall.CloseOut, Approve()],
        [Txn.on_completion() == OnCall.UpdateApplication, Reject()],
        [Txn.on_completion() == OnCall.DeleteApplication, Reject()]
    )
    
    return program

def clear_state_program():
    return Approve()
"#.to_string(),
            HashMap::from([
                ("category".to_string(), "multisig".to_string()),
                ("topic".to_string(), "algorand_smart_contracts".to_string()),
                ("file_path".to_string(), "algorand-examples/multisig.py".to_string()),
                ("language".to_string(), "python".to_string()),
                ("contract_type".to_string(), "security".to_string()),
            ])
        ),
        (
            r#"
# Account State Management in PyTeal (Algorand)
from pyteal import *

def approval_program():
    """
    Contract demonstrating local and global state management
    Similar to mapping patterns in Solidity
    """
    
    # Global state keys
    total_users_key = Bytes("total_users")
    total_balance_key = Bytes("total_balance")
    
    # Local state keys  
    user_balance_key = Bytes("balance")
    user_active_key = Bytes("active")
    
    # Initialize contract
    on_creation = Seq([
        App.globalPut(total_users_key, Int(0)),
        App.globalPut(total_balance_key, Int(0)),
        Approve()
    ])
    
    # User opts in to use the contract
    on_opt_in = Seq([
        App.localPut(Txn.sender(), user_balance_key, Int(0)),
        App.localPut(Txn.sender(), user_active_key, Int(1)),
        App.globalPut(
            total_users_key,
            App.globalGet(total_users_key) + Int(1)
        ),
        Approve()
    ])
    
    # Set user balance (like mapping[address] = value)
    on_set_balance = Seq([
        Assert(App.localGet(Txn.sender(), user_active_key) == Int(1)),  # Must be opted in
        
        # Get old balance
        old_balance = App.localGet(Txn.sender(), user_balance_key),
        new_balance = Btoi(Txn.application_args[1]),
        
        # Update user balance
        App.localPut(Txn.sender(), user_balance_key, new_balance),
        
        # Update global total
        App.globalPut(
            total_balance_key,
            App.globalGet(total_balance_key) - old_balance + new_balance
        ),
        
        Approve()
    ])
    
    # Get user balance
    on_get_balance = Seq([
        Log(Concat(
            Bytes("balance:"),
            Itob(App.localGet(Txn.sender(), user_balance_key))
        )),
        Approve()
    ])
    
    # Get global stats
    on_get_stats = Seq([
        Log(Concat(
            Bytes("users:"),
            Itob(App.globalGet(total_users_key)),
            Bytes(",total_balance:"),
            Itob(App.globalGet(total_balance_key))
        )),
        Approve()
    ])
    
    # Transfer between users
    on_transfer = Seq([
        Assert(App.localGet(Txn.sender(), user_active_key) == Int(1)),
        
        sender_balance = App.localGet(Txn.sender(), user_balance_key),
        transfer_amount = Btoi(Txn.application_args[1]),
        recipient = Txn.accounts[1],
        
        Assert(sender_balance >= transfer_amount),  # Sufficient balance
        Assert(App.localGet(recipient, user_active_key) == Int(1)),  # Recipient opted in
        
        # Update balances
        App.localPut(
            Txn.sender(), 
            user_balance_key, 
            sender_balance - transfer_amount
        ),
        App.localPut(
            recipient,
            user_balance_key,
            App.localGet(recipient, user_balance_key) + transfer_amount
        ),
        
        Approve()
    ])
    
    # Main program logic
    program = Cond(
        [Txn.application_id() == Int(0), on_creation],
        [Txn.on_completion() == OnCall.OptIn, on_opt_in],
        [Txn.on_completion() == OnCall.NoOp, 
         Cond(
             [Txn.application_args[0] == Bytes("set_balance"), on_set_balance],
             [Txn.application_args[0] == Bytes("get_balance"), on_get_balance],
             [Txn.application_args[0] == Bytes("get_stats"), on_get_stats],
             [Txn.application_args[0] == Bytes("transfer"), on_transfer]
         )],
        [Txn.on_completion() == OnCall.CloseOut, 
         Seq([
             # Decrease total users count
             App.globalPut(
                 total_users_key,
                 App.globalGet(total_users_key) - Int(1)
             ),
             # Decrease total balance
             App.globalPut(
                 total_balance_key,
                 App.globalGet(total_balance_key) - App.localGet(Txn.sender(), user_balance_key)
             ),
             Approve()
         ])],
        [Txn.on_completion() == OnCall.UpdateApplication, Reject()],
        [Txn.on_completion() == OnCall.DeleteApplication, Reject()]
    )
    
    return program

def clear_state_program():
    return Approve()
"#.to_string(),
            HashMap::from([
                ("category".to_string(), "state_management".to_string()),
                ("topic".to_string(), "algorand_smart_contracts".to_string()),
                ("file_path".to_string(), "algorand-examples/state_management.py".to_string()),
                ("language".to_string(), "python".to_string()),
                ("contract_type".to_string(), "storage".to_string()),
            ])
        ),
        (
            "Algorand is a blockchain platform designed for fast, secure, and decentralized applications. It uses a unique Pure Proof-of-Stake (PPoS) consensus mechanism and supports smart contracts through PyTeal (Python) and Reach. Key features include: Algorand Standard Assets (ASAs) for tokens, Application Call transactions for smart contracts, Atomic Transfers for multi-transaction operations, and low fees with fast finality (4-5 seconds).".to_string(),
            HashMap::from([
                ("category".to_string(), "algorand_overview".to_string()),
                ("topic".to_string(), "algorand_documentation".to_string()),
                ("language".to_string(), "python".to_string()),
                ("contract_type".to_string(), "documentation".to_string()),
            ])
        ),
        (
            "Algorand smart contracts are stateful applications that run on the Algorand blockchain. Key concepts include: PyTeal for writing contracts in Python-like syntax, Application IDs for deployed contracts, Global and Local State for data storage, Application Call transactions for interactions, Inner Transactions for multi-step operations, and the AVM (Algorand Virtual Machine) for execution.".to_string(),
            HashMap::from([
                ("category".to_string(), "algorand_concepts".to_string()),
                ("topic".to_string(), "algorand_documentation".to_string()),
                ("language".to_string(), "python".to_string()),
                ("contract_type".to_string(), "documentation".to_string()),
            ])
        ),
        (
            "Testing Algorand smart contracts can be done using the Algorand SDK with local testing networks or TestNet. Use algod client for interactions, create test accounts with algosdk.account, simulate transactions with simulate_transaction(), and verify results with pending_transaction_info(). PyTeal contracts should be compiled and tested systematically with proper error handling and state validation.".to_string(),
            HashMap::from([
                ("category".to_string(), "algorand_testing".to_string()),
                ("topic".to_string(), "algorand_documentation".to_string()),
                ("language".to_string(), "python".to_string()),
                ("contract_type".to_string(), "testing".to_string()),
            ])
        ),
    ];

    let mut successful_inserts = 0;
    for (text, metadata) in sample_documents {
        match rag_system.add_document(&text, metadata).await {
            Ok(_) => {
                successful_inserts += 1;
            }
            Err(e) => {
                info!("Failed to insert sample document: {}", e);
            }
        }
    }

    info!("Successfully inserted {} Algorand smart contract examples into RAG system", successful_inserts);
    Ok(())
}
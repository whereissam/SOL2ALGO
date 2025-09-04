# From Solidity to AGLO! - A Complete Migration Tutorial

## 🎯 Introduction

This tutorial guides you through migrating smart contracts from Ethereum’s Solidity (ERC20) to Algorand (ASA/ARC-20), highlighting key differences, migration steps, and best practices. You’ll learn how to translate common Solidity patterns into Algorand’s ecosystem using AlgoKit and the latest standards.


## 📚 Table of Contents

- Prerequisites
- Key Differences Overview
- Tutorial 1: Simple Storage Contract
- Tutorial 2: ERC20 Token Contract
- Tutorial 3: Advanced Features
- Migration Checklist
- Common Pitfalls
- Best Practices
- Resources
- Conclusion

## Prerequisites

- Familiarity with Solidity and Ethereum smart contracts.
- Basic understanding of Algorand, ASA, and smart contracts.
- AlgoKit installed for local development and testing.
- Access to Algorand documentation and ARC standards.

## Prerequisites

### What You Need to Know

- **Solidity smart contract development**: Understanding of how to write and deploy smart contracts on Ethereum.
- **Algorand smart contract development**: Familiarity with Algorand’s smart contract languages (Algorand Python, Algorand TypeScript, or TEAL) and the Algorand Standard Asset (ASA) model.
- **Blockchain concepts**: General understanding of blockchain, accounts, transactions, and token standards.

### Development Environment

To get started with Algorand development, you need to set up your environment as follows:

1. **Install Python 3.12 or higher**  
   [Python Download](https://www.python.org/downloads/)
2. **Install PipX**  
   [PipX Installation Guide](https://pypa.github.io/pipx/#on-linux-install-via-pip-requires-pip-190-or-later)
3. **Install Git**  
   [Git Installation Guide](https://github.com/git-guides/install-git#install-git)
4. **Install Docker**  
   [Docker Download](https://docker.com/download/)
5. **(Recommended) Install VSCode**  
   [VSCode Download](https://code.visualstudio.com/download)
6. **Install AlgoKit**  
   AlgoKit is the recommended toolkit for Algorand development.  
   [Getting Started with AlgoKit](https://dev.algorand.co/getting-started/algokit-quick-start/#_top)

> “AlgoKit is a simple, one-stop tool for developers to quickly and easily build and launch secure, automated, production-ready decentralized applications on the Algorand protocol — now also featuring native support for Python!”  
> [Getting Started with AlgoKit](https://dev.algorand.co/getting-started/algokit-quick-start/#_top)



## Key Differences Overview

- **Token Model**: ERC20 tokens are smart contracts; Algorand ASAs are native protocol assets. For custom logic, use ARC-20 (Smart Contract Token Specification), which closely mirrors ERC20’s interface.
- **Storage**: Solidity uses contract storage; Algorand offers global, local, and box storage for smart contracts, and native storage for ASAs.
- **Transfer**: ERC20 uses `transfer`/`transferFrom`; ASA uses asset transfer transactions, and receivers must opt-in.
- **Freeze**: ERC20 requires custom logic; ASA has built-in freeze functionality via a designated freeze address.
- **Decimals**: Set in ERC20 contract; set at ASA creation (up to 19).
- **Opt-in**: Algorand requires opt-in for asset holding, unlike Ethereum.
- **Events/Logs**: Both support events, but implementation differs.
- **Advanced Logic**: Use ARC-20 for ERC20-like smart contract tokens on Algorand[Main Differences](https://dev.algorand.co/getting-started/ethereum-to-algorand/#main-differences), [ARC-200 Spec](https://dev.algorand.co/arc-standards/arc-0200/#core-token-specification).


| Aspect            | Solidity (Ethereum)                                   | Algorand (ASA / Smart Contracts)                                                                                 |
|-------------------|------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|
| **Language**      | Solidity                                             | Python (Algorand Python), TypeScript (Algorand TypeScript), or TEAL                                              |
| **Compilation**   | EVM bytecode                                         | Compiled to TEAL, executed by the Algorand Virtual Machine (AVM)                                                 |
| **Memory/Storage**| Contract storage (mappings, arrays, variables)       | Global storage, local storage, box storage, scratch space                                                        |
| **Token Standard**| ERC-20 (implemented as a smart contract)             | ASA (native asset, no contract needed), ARC-20 (smart contract token, ERC-20-like interface)                     |
| **Transfer**      | `transfer`, `transferFrom` functions in contract     | Asset transfer transaction (ASA), or `arc200_transfer` in ARC-20 smart contract                                  |
| **Decimals**      | Set in contract                                      | Set at ASA creation (up to 19 decimals)                                                                          |
| **Freeze**        | Custom logic (not in standard)                       | Native freeze functionality via freeze address in ASA                                                            |
| **Events/Logs**   | `emit Event(...)`                                    | Logs supported; ARC-20 defines standard events like `arc200_Transfer`, `arc200_Approval`                         |
| **Access Control**| `msg.sender`                                         | `Txn.sender` or `Global.creator_address` in TEAL/Algorand Python/TypeScript                                      |
| **Deployment**    | Deploy contract, pay gas                             | ASA: asset creation transaction; Smart contract: deploy via AlgoKit, pay transaction fee                         |
| **Opt-in**        | Not required                                         | Required: receiver must opt-in to ASA before receiving tokens                                                    |
| **Advanced Logic**| Custom in contract                                   | Use ARC-20 (Smart Contract Token Specification) for ERC-20-like logic                                            |


This chart summarizes the main differences you need to consider when migrating from Solidity (Ethereum) to Algorand smart contracts and assets, as described in the knowledge sources [Main Differences](https://dev.algorand.co/getting-started/ethereum-to-algorand/#main-differences), [ASA Operations](https://dev.algorand.co/concepts/assets/asset-operations/#_top), and [ARC-200 Spec](https://dev.algorand.co/arc-standards/arc-0200/#core-token-specification).


## Tutorial 1: Simple Storage Contract

**Solidity Example**:  
A contract with a single `uint` variable and getter/setter.

**Algorand Implementation**:  
Use global storage in an Algorand smart contract.

```python
# Python (Algorand)
from algopy import ARC4Contract, GlobalState, UInt64

class SimpleStorage(ARC4Contract):
    def __init__(self):
        self.value = GlobalState(UInt64(0))

    @arc4.abimethod
    def set_value(self, v: UInt64):
        self.value = v

    @arc4.abimethod
    def get_value(self) -> UInt64:
        return self.value
```
[Global Storage Example](https://dev.algorand.co/concepts/smart-contracts/storage/global/#_top)

---

## Tutorial 2: ERC20 Token Contract

**Solidity Example**:  
Standard ERC20 contract with `transfer`, `approve`, `transferFrom`, `decimals`, etc.

**Algorand Implementation**:  
- For standard tokens, use ASA creation and transfer.
- For ERC20-like logic (allowance, approval), use ARC-20 smart contract.

**ASA Creation (TypeScript):**
```typescript
const createFungibleResult = await algorand.send.assetCreate({
  sender: randomAccountA.addr,
  total: 10_000_000n,
  decimals: 6,
  unitName: 'MYA',
  assetName: 'My Asset',
  // ...other params
})
```
[ASA Creation](https://dev.algorand.co/concepts/assets/asset-operations/#_top)

**ASA Transfer (TypeScript):**
```typescript
const transferResult = await algorand.send.assetTransfer({
  sender: randomAccountA.addr,
  assetId: 1234n,
  receiver: randomAccountB.addr,
  amount: 1n,
})
```
[ASA Transfer](https://dev.algorand.co/concepts/assets/asset-operations/#transferring-assets)

**ARC-20 Interface Example (Python):**
```python
class MyToken(ARC4Contract):
    # Implement arc200_name, arc200_symbol, arc200_decimals, arc200_totalSupply, arc200_transfer, etc.
    pass
```
[ARC-200 Spec](https://dev.algorand.co/arc-standards/arc-0200/#core-token-specification)

---

## Tutorial 3: Advanced Features

- **Freeze**: Use ASA’s built-in freeze address and asset freeze transactions.
- **Custom Logic**: Implement in ARC-20 smart contract (e.g., transfer restrictions, mint/burn).
- **Box Storage**: For large or dynamic data, use box storage in Algorand smart contracts.

---

## Migration Checklist

1. Map ERC20 parameters to ASA fields (total, decimals, name, symbol).
2. Replace contract deployment with ASA creation transaction.
3. Replace `transfer`/`transferFrom` with asset transfer transactions.
4. Implement ARC-20 contract for custom logic (approval, allowance).
5. Use ASA freeze address for freezing logic.
6. Ensure all recipients opt-in to the ASA.
7. Test all flows, including error conditions and event emissions.

## Common Pitfalls

- **Opt-in Requirement**: Transfers will fail if the receiver hasn’t opted in.
- **Minimum Balance**: Accounts must maintain a minimum balance for each ASA held.
- **Event Differences**: Event/logging mechanisms differ between Solidity and Algorand.
- **Incompatibility**: ARC-20 tokens are not backward compatible with ASA-based tokens; applications must handle both if supporting both standards[Backwards Compatibility](https://dev.algorand.co/arc-standards/arc-0200/#backwards-compatibility).


## Best Practices

### 1. **Use Appropriate Types**
- Use `UInt64`, `Bytes`, and other Algorand types for storage and method parameters[Best Practices Python](https://dev.algorand.co/concepts/smart-contracts/languages/python/#best-practices).
### 2. **Optimize Storage Access**
- Use global/local/box storage as appropriate for your contract’s needs.
### 3. **Handle Errors Gracefully**
- Use assertions and explicit error handling in Algorand smart contracts[Error Handling](https://dev.algorand.co/algokit/languages/python/lg-errors/#_top).
### 4. **Write Comprehensive Tests**
- Use AlgoKit’s testing frameworks for Python and TypeScript to test all contract logic and edge cases[Testing Guide Python](https://dev.algorand.co/algokit/unit-testing/python/overview/#_top), [Testing Guide TypeScript](https://dev.algorand.co/algokit/unit-testing/typescript/overview/#_top).
  
## Resources

- [Algorand Developer Portal](https://dev.algorand.co/)
- [ASA Operations](https://dev.algorand.co/concepts/assets/asset-operations/#_top)
- [ARC-20 (Smart ASA)](https://dev.algorand.co/arc-standards/arc-0020/#_top)
- [ARC-200 (Smart Contract Token)](https://dev.algorand.co/arc-standards/arc-0200/#_top)
- [AlgoKit Documentation](https://dev.algorand.co/algokit/)

## Conclusion

Migrating from Solidity to Algorand involves understanding key differences in asset models, storage, and transaction patterns. By leveraging ASA for standard tokens and ARC-20 for advanced logic, you can efficiently port your Ethereum contracts to Algorand, taking advantage of its performance and security features. For further details, consult the official documentation and ARC standards.


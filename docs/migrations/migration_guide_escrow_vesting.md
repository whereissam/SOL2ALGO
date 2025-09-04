# Escrow & Vesting Implementation: Solidity vs Algorand

## Overview
A comprehensive comparison between secure payment holding (escrow) and time-locked token release (vesting) mechanisms. This example demonstrates how to implement trustless payment systems with dispute resolution and linear token vesting with time-based releases in both blockchain platforms.

## Solidity Implementation (Escrow)

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

/// @title SimpleEscrow
/// @notice A simple escrow contract for secure payments between parties
/// @dev Demonstrates payment holding, dispute resolution, and secure transfers
contract SimpleEscrow {
    // Escrow states
    enum EscrowState { Created, Funded, Completed, Disputed, Refunded }
    
    // Escrow struct
    struct Escrow {
        address payer;
        address payee;
        address arbiter;
        uint256 amount;
        EscrowState state;
        uint256 createdAt;
        uint256 deadline;
        string description;
    }
    
    // State variables
    address public owner;
    uint256 public nextEscrowId;
    uint256 public totalEscrows;
    uint256 public feePercentage; // Fee in basis points (1% = 100)
    mapping(uint256 => Escrow) public escrows;
    mapping(address => uint256[]) public userEscrows;
    mapping(address => uint256) public pendingWithdrawals;
    
    // Events
    event EscrowCreated(
        uint256 indexed escrowId,
        address indexed payer,
        address indexed payee,
        address arbiter,
        uint256 amount,
        uint256 deadline
    );
    event EscrowFunded(uint256 indexed escrowId, address indexed payer, uint256 amount);
    event EscrowCompleted(uint256 indexed escrowId, address indexed payee, uint256 amount);
    event EscrowDisputed(uint256 indexed escrowId, address indexed disputeInitiator);
    event EscrowRefunded(uint256 indexed escrowId, address indexed payer, uint256 amount);
    event DisputeResolved(uint256 indexed escrowId, address indexed winner, uint256 amount);
    event WithdrawalRequested(address indexed user, uint256 amount);
    event FeeChanged(uint256 oldFee, uint256 newFee);
    
    // Custom errors
    error EscrowNotFound(uint256 escrowId);
    error InvalidState(uint256 escrowId, EscrowState current, EscrowState required);
    error NotAuthorized(address caller);
    error InsufficientFunds(uint256 required, uint256 available);
    error DeadlineExpired(uint256 escrowId);
    error DeadlineNotExpired(uint256 escrowId);
    
    // Modifiers
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }
    
    modifier escrowExists(uint256 escrowId) {
        if (escrows[escrowId].payer == address(0)) {
            revert EscrowNotFound(escrowId);
        }
        _;
    }
    
    modifier onlyParties(uint256 escrowId) {
        Escrow storage escrow = escrows[escrowId];
        if (msg.sender != escrow.payer && msg.sender != escrow.payee && msg.sender != escrow.arbiter) {
            revert NotAuthorized(msg.sender);
        }
        _;
    }
    
    modifier inState(uint256 escrowId, EscrowState requiredState) {
        EscrowState currentState = escrows[escrowId].state;
        if (currentState != requiredState) {
            revert InvalidState(escrowId, currentState, requiredState);
        }
        _;
    }
    
    /// @notice Constructor sets owner and fee
    /// @param _feePercentage Fee percentage in basis points (1% = 100)
    constructor(uint256 _feePercentage) {
        owner = msg.sender;
        feePercentage = _feePercentage;
        nextEscrowId = 1;
    }
    
    /// @notice Create a new escrow
    /// @param payee Address to receive payment
    /// @param arbiter Address to resolve disputes
    /// @param deadline Timestamp when escrow expires
    /// @param description Description of the escrow
    /// @return escrowId The ID of the created escrow
    function createEscrow(
        address payee,
        address arbiter,
        uint256 deadline,
        string memory description
    ) public payable returns (uint256) {
        require(payee != address(0), "Payee cannot be zero address");
        require(arbiter != address(0), "Arbiter cannot be zero address");
        require(deadline > block.timestamp, "Deadline must be in the future");
        require(msg.value > 0, "Escrow amount must be greater than 0");
        
        uint256 escrowId = nextEscrowId++;
        totalEscrows++;
        
        escrows[escrowId] = Escrow({
            payer: msg.sender,
            payee: payee,
            arbiter: arbiter,
            amount: msg.value,
            state: EscrowState.Funded,
            createdAt: block.timestamp,
            deadline: deadline,
            description: description
        });
        
        userEscrows[msg.sender].push(escrowId);
        userEscrows[payee].push(escrowId);
        
        emit EscrowCreated(escrowId, msg.sender, payee, arbiter, msg.value, deadline);
        emit EscrowFunded(escrowId, msg.sender, msg.value);
        
        return escrowId;
    }
    
    /// @notice Complete an escrow (releases payment to payee)
    /// @param escrowId The escrow ID
    function completeEscrow(uint256 escrowId) public 
        escrowExists(escrowId) 
        inState(escrowId, EscrowState.Funded) 
        onlyParties(escrowId) 
    {
        Escrow storage escrow = escrows[escrowId];
        
        // Only payer or arbiter can complete
        if (msg.sender != escrow.payer && msg.sender != escrow.arbiter) {
            revert NotAuthorized(msg.sender);
        }
        
        escrow.state = EscrowState.Completed;
        
        // Calculate fee
        uint256 fee = (escrow.amount * feePercentage) / 10000;
        uint256 payeeAmount = escrow.amount - fee;
        
        // Transfer to payee
        pendingWithdrawals[escrow.payee] += payeeAmount;
        
        // Transfer fee to owner
        if (fee > 0) {
            pendingWithdrawals[owner] += fee;
        }
        
        emit EscrowCompleted(escrowId, escrow.payee, payeeAmount);
    }
    
    /// @notice Dispute an escrow
    /// @param escrowId The escrow ID
    function disputeEscrow(uint256 escrowId) public 
        escrowExists(escrowId) 
        inState(escrowId, EscrowState.Funded) 
        onlyParties(escrowId) 
    {
        Escrow storage escrow = escrows[escrowId];
        
        // Only payer or payee can dispute
        if (msg.sender != escrow.payer && msg.sender != escrow.payee) {
            revert NotAuthorized(msg.sender);
        }
        
        escrow.state = EscrowState.Disputed;
        emit EscrowDisputed(escrowId, msg.sender);
    }
    
    /// @notice Resolve a dispute (arbiter only)
    /// @param escrowId The escrow ID
    /// @param winner Address to receive the escrowed amount
    function resolveDispute(uint256 escrowId, address winner) public 
        escrowExists(escrowId) 
        inState(escrowId, EscrowState.Disputed) 
    {
        Escrow storage escrow = escrows[escrowId];
        
        // Only arbiter can resolve
        if (msg.sender != escrow.arbiter) {
            revert NotAuthorized(msg.sender);
        }
        
        require(winner == escrow.payer || winner == escrow.payee, "Winner must be payer or payee");
        
        escrow.state = EscrowState.Completed;
        
        // No fee for disputed escrows
        pendingWithdrawals[winner] += escrow.amount;
        
        emit DisputeResolved(escrowId, winner, escrow.amount);
    }
    
    /// @notice Refund an expired escrow
    /// @param escrowId The escrow ID
    function refundExpiredEscrow(uint256 escrowId) public 
        escrowExists(escrowId) 
        inState(escrowId, EscrowState.Funded) 
    {
        Escrow storage escrow = escrows[escrowId];
        
        if (block.timestamp <= escrow.deadline) {
            revert DeadlineNotExpired(escrowId);
        }
        
        escrow.state = EscrowState.Refunded;
        pendingWithdrawals[escrow.payer] += escrow.amount;
        
        emit EscrowRefunded(escrowId, escrow.payer, escrow.amount);
    }
    
    /// @notice Withdraw pending funds
    function withdraw() public {
        uint256 amount = pendingWithdrawals[msg.sender];
        require(amount > 0, "No funds to withdraw");
        
        pendingWithdrawals[msg.sender] = 0;
        payable(msg.sender).transfer(amount);
        
        emit WithdrawalRequested(msg.sender, amount);
    }
    
    /// @notice Get escrow details
    /// @param escrowId The escrow ID
    /// @return The escrow details
    function getEscrow(uint256 escrowId) public view escrowExists(escrowId) returns (Escrow memory) {
        return escrows[escrowId];
    }
    
    /// @notice Get user's escrow IDs
    /// @param user The user address
    /// @return Array of escrow IDs
    function getUserEscrows(address user) public view returns (uint256[] memory) {
        return userEscrows[user];
    }
    
    /// @notice Get pending withdrawal amount for a user
    /// @param user The user address
    /// @return The pending withdrawal amount
    function getPendingWithdrawal(address user) public view returns (uint256) {
        return pendingWithdrawals[user];
    }
    
    /// @notice Set fee percentage (owner only)
    /// @param newFeePercentage New fee percentage in basis points
    function setFeePercentage(uint256 newFeePercentage) public onlyOwner {
        require(newFeePercentage <= 1000, "Fee cannot exceed 10%"); // Max 10%
        uint256 oldFee = feePercentage;
        feePercentage = newFeePercentage;
        emit FeeChanged(oldFee, newFeePercentage);
    }
    
    /// @notice Transfer ownership
    /// @param newOwner New owner address
    function transferOwnership(address newOwner) public onlyOwner {
        require(newOwner != address(0), "New owner cannot be zero address");
        owner = newOwner;
    }
}
```

## Algorand Implementation (TEALScript + PyTeal)

```typescript
// Algorand Smart Contract using TEALScript
import {
  Contract,
  Txn,
  Global,
  Assert,
  log,
  sendPayment,
  BoxMap,
  BoxRef,
  Bytes,
  sendAssetTransfer,
  AssetTransferTxn,
} from '@algorandfoundation/tealscript';

// Escrow states (stored as bytes)
const ESCROW_CREATED = 'created';
const ESCROW_FUNDED = 'funded';
const ESCROW_COMPLETED = 'completed';
const ESCROW_DISPUTED = 'disputed';
const ESCROW_REFUNDED = 'refunded';

// Vesting states
const VESTING_ACTIVE = 'active';
const VESTING_REVOKED = 'revoked';

type EscrowData = {
  payer: bytes;
  payee: bytes;
  arbiter: bytes;
  amount: uint64;
  state: bytes;
  createdAt: uint64;
  deadline: uint64;
  description: bytes;
};

type VestingSchedule = {
  beneficiary: bytes;
  startTime: uint64;
  duration: uint64;
  totalAmount: uint64;
  releasedAmount: uint64;
  revoked: boolean;
  assetId: uint64;
};

export class EscrowVesting extends Contract {
  // Contract state
  owner = GlobalStateKey<bytes>();
  nextEscrowId = GlobalStateKey<uint64>();
  nextVestingId = GlobalStateKey<uint64>();
  feePercentage = GlobalStateKey<uint64>();
  
  // Box storage for escrows and vesting schedules
  escrows = BoxMap<uint64, EscrowData>();
  vestings = BoxMap<uint64, VestingSchedule>();
  pendingWithdrawals = BoxMap<bytes, uint64>();
  userEscrows = BoxMap<bytes, uint64[]>();
  userVestings = BoxMap<bytes, uint64[]>();

  /**
   * Initialize the contract
   */
  createApplication(feePercentage: uint64): void {
    this.owner.value = Txn.sender;
    this.nextEscrowId.value = 1;
    this.nextVestingId.value = 1;
    this.feePercentage.value = feePercentage;
  }

  /**
   * Create a new escrow
   */
  createEscrow(
    payee: bytes,
    arbiter: bytes,
    deadline: uint64,
    description: bytes,
    payment: PayTxn
  ): uint64 {
    // Verify payment transaction
    Assert(payment.sender === Txn.sender);
    Assert(payment.receiver === this.app.address);
    Assert(payment.amount > 0);
    Assert(deadline > Global.latestTimestamp);
    Assert(payee.length === 32);
    Assert(arbiter.length === 32);

    const escrowId = this.nextEscrowId.value;
    this.nextEscrowId.value = escrowId + 1;

    const escrowData: EscrowData = {
      payer: Txn.sender,
      payee: payee,
      arbiter: arbiter,
      amount: payment.amount,
      state: Bytes(ESCROW_FUNDED),
      createdAt: Global.latestTimestamp,
      deadline: deadline,
      description: description,
    };

    this.escrows(escrowId).value = escrowData;

    // Add to user escrow lists
    const payerEscrows = this.userEscrows(Txn.sender).exists
      ? this.userEscrows(Txn.sender).value
      : [];
    payerEscrows.push(escrowId);
    this.userEscrows(Txn.sender).value = payerEscrows;

    const payeeEscrows = this.userEscrows(payee).exists
      ? this.userEscrows(payee).value
      : [];
    payeeEscrows.push(escrowId);
    this.userEscrows(payee).value = payeeEscrows;

    log('EscrowCreated', escrowId, Txn.sender, payee, payment.amount);
    return escrowId;
  }

  /**
   * Complete an escrow (release payment to payee)
   */
  completeEscrow(escrowId: uint64): void {
    Assert(this.escrows(escrowId).exists);
    const escrow = this.escrows(escrowId).value;
    
    Assert(escrow.state === Bytes(ESCROW_FUNDED));
    Assert(Txn.sender === escrow.payer || Txn.sender === escrow.arbiter);

    // Update escrow state
    escrow.state = Bytes(ESCROW_COMPLETED);
    this.escrows(escrowId).value = escrow;

    // Calculate fee
    const fee = (escrow.amount * this.feePercentage.value) / 10000;
    const payeeAmount = escrow.amount - fee;

    // Add to pending withdrawals
    const currentPending = this.pendingWithdrawals(escrow.payee).exists
      ? this.pendingWithdrawals(escrow.payee).value
      : 0;
    this.pendingWithdrawals(escrow.payee).value = currentPending + payeeAmount;

    if (fee > 0) {
      const ownerPending = this.pendingWithdrawals(this.owner.value).exists
        ? this.pendingWithdrawals(this.owner.value).value
        : 0;
      this.pendingWithdrawals(this.owner.value).value = ownerPending + fee;
    }

    log('EscrowCompleted', escrowId, escrow.payee, payeeAmount);
  }

  /**
   * Dispute an escrow
   */
  disputeEscrow(escrowId: uint64): void {
    Assert(this.escrows(escrowId).exists);
    const escrow = this.escrows(escrowId).value;
    
    Assert(escrow.state === Bytes(ESCROW_FUNDED));
    Assert(Txn.sender === escrow.payer || Txn.sender === escrow.payee);

    escrow.state = Bytes(ESCROW_DISPUTED);
    this.escrows(escrowId).value = escrow;

    log('EscrowDisputed', escrowId, Txn.sender);
  }

  /**
   * Resolve a dispute (arbiter only)
   */
  resolveDispute(escrowId: uint64, winner: bytes): void {
    Assert(this.escrows(escrowId).exists);
    const escrow = this.escrows(escrowId).value;
    
    Assert(escrow.state === Bytes(ESCROW_DISPUTED));
    Assert(Txn.sender === escrow.arbiter);
    Assert(winner === escrow.payer || winner === escrow.payee);

    escrow.state = Bytes(ESCROW_COMPLETED);
    this.escrows(escrowId).value = escrow;

    // No fee for disputed escrows
    const currentPending = this.pendingWithdrawals(winner).exists
      ? this.pendingWithdrawals(winner).value
      : 0;
    this.pendingWithdrawals(winner).value = currentPending + escrow.amount;

    log('DisputeResolved', escrowId, winner, escrow.amount);
  }

  /**
   * Refund an expired escrow
   */
  refundExpiredEscrow(escrowId: uint64): void {
    Assert(this.escrows(escrowId).exists);
    const escrow = this.escrows(escrowId).value;
    
    Assert(escrow.state === Bytes(ESCROW_FUNDED));
    Assert(Global.latestTimestamp > escrow.deadline);

    escrow.state = Bytes(ESCROW_REFUNDED);
    this.escrows(escrowId).value = escrow;

    const currentPending = this.pendingWithdrawals(escrow.payer).exists
      ? this.pendingWithdrawals(escrow.payer).value
      : 0;
    this.pendingWithdrawals(escrow.payer).value = currentPending + escrow.amount;

    log('EscrowRefunded', escrowId, escrow.payer, escrow.amount);
  }

  /**
   * Create a vesting schedule with asset support
   */
  createVesting(
    beneficiary: bytes,
    durationSeconds: uint64,
    assetId: uint64,
    assetTransfer: AssetTransferTxn
  ): uint64 {
    // Verify asset transfer
    Assert(assetTransfer.sender === Txn.sender);
    Assert(assetTransfer.assetReceiver === this.app.address);
    Assert(assetTransfer.assetAmount > 0);
    Assert(assetTransfer.xferAsset === assetId);
    Assert(beneficiary.length === 32);

    const vestingId = this.nextVestingId.value;
    const currentTime = Global.latestTimestamp;
    
    this.nextVestingId.value = vestingId + 1;

    const vestingSchedule: VestingSchedule = {
      beneficiary: beneficiary,
      startTime: currentTime,
      duration: durationSeconds,
      totalAmount: assetTransfer.assetAmount,
      releasedAmount: 0,
      revoked: false,
      assetId: assetId,
    };

    this.vestings(vestingId).value = vestingSchedule;

    // Add to user vesting list
    const userVestings = this.userVestings(beneficiary).exists
      ? this.userVestings(beneficiary).value
      : [];
    userVestings.push(vestingId);
    this.userVestings(beneficiary).value = userVestings;

    log('VestingCreated', vestingId, beneficiary, currentTime, durationSeconds, assetTransfer.assetAmount);
    return vestingId;
  }

  /**
   * Release vested tokens
   */
  releaseVestedTokens(vestingId: uint64): void {
    Assert(this.vestings(vestingId).exists);
    const vesting = this.vestings(vestingId).value;
    
    Assert(!vesting.revoked);

    const currentTime = Global.latestTimestamp;
    const releasableAmount = this.calculateReleasableAmount(vesting, currentTime);
    Assert(releasableAmount > 0);

    vesting.releasedAmount = vesting.releasedAmount + releasableAmount;
    this.vestings(vestingId).value = vesting;

    // Transfer tokens to beneficiary
    sendAssetTransfer({
      assetReceiver: vesting.beneficiary,
      assetAmount: releasableAmount,
      xferAsset: vesting.assetId,
    });

    log('TokensReleased', vestingId, vesting.beneficiary, releasableAmount);
  }

  /**
   * Revoke a vesting schedule (owner only)
   */
  revokeVesting(vestingId: uint64): void {
    Assert(Txn.sender === this.owner.value);
    Assert(this.vestings(vestingId).exists);
    
    const vesting = this.vestings(vestingId).value;
    Assert(!vesting.revoked);

    const currentTime = Global.latestTimestamp;
    
    // Release any vested tokens first
    const releasableAmount = this.calculateReleasableAmount(vesting, currentTime);
    if (releasableAmount > 0) {
      vesting.releasedAmount = vesting.releasedAmount + releasableAmount;
      
      sendAssetTransfer({
        assetReceiver: vesting.beneficiary,
        assetAmount: releasableAmount,
        xferAsset: vesting.assetId,
      });
    }

    // Calculate refund amount
    const refundAmount = vesting.totalAmount - vesting.releasedAmount;
    vesting.revoked = true;
    this.vestings(vestingId).value = vesting;

    // Refund remaining tokens to owner
    if (refundAmount > 0) {
      sendAssetTransfer({
        assetReceiver: this.owner.value,
        assetAmount: refundAmount,
        xferAsset: vesting.assetId,
      });
    }

    log('VestingRevoked', vestingId, vesting.beneficiary, refundAmount);
  }

  /**
   * Withdraw pending ALGO funds
   */
  withdraw(): void {
    const caller = Txn.sender;
    Assert(this.pendingWithdrawals(caller).exists);
    
    const amount = this.pendingWithdrawals(caller).value;
    Assert(amount > 0);

    this.pendingWithdrawals(caller).delete();

    sendPayment({
      receiver: caller,
      amount: amount,
    });

    log('WithdrawalCompleted', caller, amount);
  }

  /**
   * Calculate releasable amount for a vesting schedule
   */
  private calculateReleasableAmount(vesting: VestingSchedule, currentTime: uint64): uint64 {
    const vestedAmount = this.calculateVestedAmount(vesting, currentTime);
    return vestedAmount - vesting.releasedAmount;
  }

  /**
   * Calculate vested amount for a vesting schedule
   */
  private calculateVestedAmount(vesting: VestingSchedule, currentTime: uint64): uint64 {
    if (currentTime < vesting.startTime) {
      return 0;
    }

    const endTime = vesting.startTime + vesting.duration;
    
    if (currentTime >= endTime) {
      return vesting.totalAmount;
    }

    const elapsed = currentTime - vesting.startTime;
    const vested = (vesting.totalAmount * elapsed) / vesting.duration;
    
    return vested;
  }

  // View methods
  getEscrow(escrowId: uint64): EscrowData {
    Assert(this.escrows(escrowId).exists);
    return this.escrows(escrowId).value;
  }

  getVestingSchedule(vestingId: uint64): VestingSchedule {
    Assert(this.vestings(vestingId).exists);
    return this.vestings(vestingId).value;
  }

  getPendingWithdrawal(user: bytes): uint64 {
    return this.pendingWithdrawals(user).exists ? this.pendingWithdrawals(user).value : 0;
  }

  getReleasableAmount(vestingId: uint64): uint64 {
    Assert(this.vestings(vestingId).exists);
    const vesting = this.vestings(vestingId).value;
    return this.calculateReleasableAmount(vesting, Global.latestTimestamp);
  }

  getVestedAmount(vestingId: uint64): uint64 {
    Assert(this.vestings(vestingId).exists);
    const vesting = this.vestings(vestingId).value;
    return this.calculateVestedAmount(vesting, Global.latestTimestamp);
  }

  getUserEscrows(user: bytes): uint64[] {
    return this.userEscrows(user).exists ? this.userEscrows(user).value : [];
  }

  getUserVestings(user: bytes): uint64[] {
    return this.userVestings(user).exists ? this.userVestings(user).value : [];
  }

  getOwner(): bytes {
    return this.owner.value;
  }

  getFeePercentage(): uint64 {
    return this.feePercentage.value;
  }

  setFeePercentage(newFeePercentage: uint64): void {
    Assert(Txn.sender === this.owner.value);
    Assert(newFeePercentage <= 1000); // Max 10%
    this.feePercentage.value = newFeePercentage;
    log('FeeChanged', newFeePercentage);
  }
}
```

## Key Migration Points

### 1. State Machine Management
**Solidity:**
```solidity
enum EscrowState { Created, Funded, Completed, Disputed, Refunded }

modifier inState(uint256 escrowId, EscrowState requiredState) {
    EscrowState currentState = escrows[escrowId].state;
    if (currentState != requiredState) {
        revert InvalidState(escrowId, currentState, requiredState);
    }
    _;
}
```

**Algorand TEALScript:**
```typescript
// State constants as bytes
const ESCROW_CREATED = 'created';
const ESCROW_FUNDED = 'funded';
const ESCROW_COMPLETED = 'completed';
const ESCROW_DISPUTED = 'disputed';
const ESCROW_REFUNDED = 'refunded';

// State validation using Assert
Assert(escrow.state === Bytes(ESCROW_FUNDED));
```

### 2. Time-based Operations
**Solidity:**
```solidity
require(deadline > block.timestamp, "Deadline must be in the future");
if (block.timestamp <= escrow.deadline) {
    revert DeadlineNotExpired(escrowId);
}
```

**Algorand TEALScript:**
```typescript
// Get current timestamp
const currentTime = Global.latestTimestamp;
Assert(deadline > currentTime);
Assert(currentTime > escrow.deadline);
```

### 3. Complex Data Structures
**Solidity:**
```solidity
struct Escrow {
    address payer;
    address payee;
    address arbiter;
    uint256 amount;
    EscrowState state;
    uint256 createdAt;
    uint256 deadline;
    string description;
}
```

**Algorand TEALScript:**
```typescript
type EscrowData = {
  payer: bytes;
  payee: bytes;
  arbiter: bytes;
  amount: uint64;
  state: bytes;
  createdAt: uint64;
  deadline: uint64;
  description: bytes;
};

type VestingSchedule = {
  beneficiary: bytes;
  startTime: uint64;
  duration: uint64;
  totalAmount: uint64;
  releasedAmount: uint64;
  revoked: boolean;
  assetId: uint64;
};
```

### 4. Vesting Calculations
**Solidity:**
```solidity
function vesting_schedule(
    uint256 total_allocation,
    uint256 current_time
) internal view returns (uint256) {
    if (current_time < start_time) {
        return 0;
    } else if (current_time >= end_time) {
        return total_allocation;
    } else {
        return (total_allocation * (current_time - start_time)) / duration_time;
    }
}
```

**Algorand TEALScript:**
```typescript
private calculateVestedAmount(vesting: VestingSchedule, currentTime: uint64): uint64 {
  if (currentTime < vesting.startTime) {
    return 0;
  }

  const endTime = vesting.startTime + vesting.duration;
  
  if (currentTime >= endTime) {
    return vesting.totalAmount;
  }

  const elapsed = currentTime - vesting.startTime;
  const vested = (vesting.totalAmount * elapsed) / vesting.duration;
  
  return vested;
}
```

### 5. Payment Handling
**Solidity:**
```solidity
function createEscrow(
    address payee,
    address arbiter,
    uint256 deadline,
    string memory description
) public payable returns (uint256) {
    require(msg.value > 0, "Escrow amount must be greater than 0");
    // Use msg.value for amount
}
```

**Algorand TEALScript:**
```typescript
createEscrow(
  payee: bytes,
  arbiter: bytes,
  deadline: uint64,
  description: bytes,
  payment: PayTxn
): uint64 {
  // Verify payment transaction
  Assert(payment.sender === Txn.sender);
  Assert(payment.receiver === this.app.address);
  Assert(payment.amount > 0);
  // Use payment.amount for amount
}
```

## Migration Steps

### Step 1: Convert Data Structures
1. Replace `struct` with TypeScript `type` definitions
2. Use `bytes` instead of `address` (32-byte arrays)
3. Use `uint64` instead of `uint256` for most numeric values
4. Use `uint64` for timestamp values (Unix timestamp)
5. Use `BoxMap` for persistent storage

### Step 2: Convert State Management
1. Use string constants for state values stored as `bytes`
2. Use `Assert()` statements instead of modifiers
3. Use direct boolean logic for state validation
4. Handle state transitions with direct assignment

### Step 3: Convert Time Operations
1. Use `Global.latestTimestamp` instead of `block.timestamp`
2. Handle time arithmetic with native TypeScript operators
3. Use `uint64` type for timestamps consistently
4. Algorand uses Unix timestamps (seconds since epoch)

### Step 4: Convert Payment Handling
1. Use transaction verification with `PayTxn` and `AssetTransferTxn`
2. Verify transaction properties with `Assert()` statements
3. Use `sendPayment()` and `sendAssetTransfer()` for outgoing transfers
4. Handle both ALGO payments and ASA (Algorand Standard Assets)

### Step 5: Convert Storage Operations
1. Use `BoxMap<K, V>` for key-value storage (more efficient than global state)
2. Use `GlobalStateKey<T>` for simple global values
3. Check `.exists` property before accessing box values
4. Use native TypeScript arrays for lists

### Step 6: Add Verification and Logging
1. Use `Assert()` statements for all validation
2. Use `log()` function for event emission
3. Handle overflow implicitly (TEALScript has built-in checks)
4. Use early returns with `Assert()` for error conditions

## Common Patterns

### Multi-Party Authorization
**Solidity:**
```solidity
modifier onlyParties(uint256 escrowId) {
    Escrow storage escrow = escrows[escrowId];
    if (msg.sender != escrow.payer && msg.sender != escrow.payee && msg.sender != escrow.arbiter) {
        revert NotAuthorized(msg.sender);
    }
    _;
}
```

**Algorand TEALScript:**
```typescript
private checkAuthorization(escrow: EscrowData, caller: bytes): void {
  Assert(
    caller === escrow.payer || 
    caller === escrow.payee || 
    caller === escrow.arbiter
  );
}

// Usage in function:
this.checkAuthorization(escrow, Txn.sender);
```

### Fee Calculations
**Solidity:**
```solidity
uint256 fee = (escrow.amount * feePercentage) / 10000;
uint256 payeeAmount = escrow.amount - fee;
```

**Algorand TEALScript:**
```typescript
const fee = (escrow.amount * this.feePercentage.value) / 10000;
const payeeAmount = escrow.amount - fee;
```

### Pending Withdrawals Pattern
**Solidity:**
```solidity
mapping(address => uint256) public pendingWithdrawals;

function withdraw() public {
    uint256 amount = pendingWithdrawals[msg.sender];
    require(amount > 0, "No funds to withdraw");
    
    pendingWithdrawals[msg.sender] = 0;
    payable(msg.sender).transfer(amount);
}
```

**Algorand TEALScript:**
```typescript
pendingWithdrawals = BoxMap<bytes, uint64>();

withdraw(): void {
  const caller = Txn.sender;
  Assert(this.pendingWithdrawals(caller).exists);
  
  const amount = this.pendingWithdrawals(caller).value;
  Assert(amount > 0);

  this.pendingWithdrawals(caller).delete();

  sendPayment({
    receiver: caller,
    amount: amount,
  });
}
```

### Linear Vesting Schedule with Asset Support
**Solidity:**
```solidity
function vesting_schedule(
    uint256 total_allocation,
    uint256 current_time
) internal view returns (uint256) {
    if (current_time < start_time) {
        return 0;
    } else if (current_time >= end_time) {
        return total_allocation;
    } else {
        return (total_allocation * (current_time - start_time)) / duration_time;
    }
}
```

**Algorand TEALScript:**
```typescript
private calculateVestedAmount(vesting: VestingSchedule, currentTime: uint64): uint64 {
  if (currentTime < vesting.startTime) {
    return 0;
  }

  const endTime = vesting.startTime + vesting.duration;
  
  if (currentTime >= endTime) {
    return vesting.totalAmount;
  }

  const elapsed = currentTime - vesting.startTime;
  const vested = (vesting.totalAmount * elapsed) / vesting.duration;
  
  return vested;
}

// Release tokens with asset transfer
releaseVestedTokens(vestingId: uint64): void {
  const vesting = this.vestings(vestingId).value;
  const releasableAmount = this.calculateReleasableAmount(vesting, Global.latestTimestamp);
  
  sendAssetTransfer({
    assetReceiver: vesting.beneficiary,
    assetAmount: releasableAmount,
    xferAsset: vesting.assetId,
  });
}
```

## Best Practices

### 1. State Management
- Use `Assert()` statements for all state validation
- Use string constants for state values stored as bytes
- Handle state transitions with direct assignment
- Use boolean flags for simple state tracking

### 2. Time Operations
- Use `Global.latestTimestamp` for current time
- Handle time arithmetic with native operators
- Use consistent time units (seconds in Algorand)
- Validate time constraints with Assert statements

### 3. Financial Operations
- Use pending withdrawals pattern for security
- Verify all incoming transactions with Assert
- Support both ALGO and ASA (Algorand Standard Assets)
- Use atomic transactions for complex operations

### 4. Access Control
- Implement explicit permission checks with Assert
- Use transaction sender validation
- Validate all transaction parameters
- Consider multi-signature patterns with logic signatures

### 5. Data Structures and Storage
- Use `BoxMap` for efficient key-value storage
- Use `GlobalStateKey` for simple global values
- Check `.exists` before accessing box values
- Consider box storage costs (400 microALGO per box)

### 6. Transaction Handling
- Always verify transaction properties (sender, receiver, amount)
- Use grouped transactions for complex operations
- Handle both payment and asset transfer transactions
- Validate asset IDs for token operations

### 7. Asset Management
- Support Algorand Standard Assets (ASAs) for token vesting
- Use `sendAssetTransfer()` for token transfers
- Verify asset opt-in status before transfers
- Handle asset creation and configuration

This migration demonstrates how Solidity's escrow and vesting patterns translate to Algorand with native asset support, efficient box storage, and Algorand's unique transaction model while maintaining the security guarantees of the original patterns.
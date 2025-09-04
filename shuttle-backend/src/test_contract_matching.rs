use crate::contract_matcher::ContractMatcher;

#[tokio::test] 
async fn test_contract_matching() {
    // Test contract matcher creation with non-existent paths
    // This is a unit test to verify the ContractMatcher can be created
    let solidity_path = "./test_solidity".to_string();
    let algo_path = "./test_algorand".to_string();
    
    let matcher = ContractMatcher::new(solidity_path.clone(), algo_path.clone());
    
    // Verify the matcher was created with correct paths
    assert_eq!(matcher.solidity_base_path, solidity_path);
    assert_eq!(matcher.algo_base_path, algo_path);
    
    // Note: This test doesn't check file system operations since those depend on 
    // external files existing. In a real scenario, you'd want integration tests
    // with actual contract files.
    println!("ContractMatcher created successfully with Solidity path: {} and Algorand path: {}", 
        matcher.solidity_base_path, matcher.algo_base_path);
}

#[tokio::test]
async fn test_contract_mapping_configuration() {
    // Test the contract mappings are properly configured for Algorand
    let solidity_path = "./test_solidity".to_string();
    let algo_path = "./test_algorand".to_string();
    
    let matcher = ContractMatcher::new(solidity_path, algo_path);
    
    // Test that get_contract_mappings returns the expected mappings
    let mappings = matcher.get_contract_mappings();
    
    // Verify key contract types are mapped
    assert!(mappings.contains_key("SimpleERC20"), "Should have SimpleERC20 mapping");
    assert!(mappings.contains_key("Flipper"), "Should have Flipper mapping"); 
    assert!(mappings.contains_key("Counter"), "Should have Counter mapping");
    assert!(mappings.contains_key("SimpleNFT"), "Should have SimpleNFT mapping");
    
    // Verify the mappings point to Algorand files
    if let Some(erc20_path) = mappings.get("SimpleERC20") {
        assert!(erc20_path.ends_with(".py"), "ERC20 should map to Python/Algorand file");
    }
    
    println!("Contract mappings configured correctly for {} contract types", mappings.len());
}
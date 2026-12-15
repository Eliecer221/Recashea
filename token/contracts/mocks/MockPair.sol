// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface IERC20Like {
    function transfer(address to, uint256 amount) external returns (bool);
}

/// @dev Solo para pruebas: simula un par de liquidez y una wallet con código.
contract MockPair {
    function push(address token, address to, uint256 amount) external {
        IERC20Like(token).transfer(to, amount);
    }
}

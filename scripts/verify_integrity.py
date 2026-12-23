#!/usr/bin/env python3
"""
File Integrity Checker Demo CLI Tool
Supports MD5, SHA-1, SHA-256, SHA-512 calculation, expected hash validation, 
manifest creation (.sha256 / .md5 / checksums.txt), and batch checking.
"""

import sys
import os
import hashlib
import argparse
from typing import Dict, Tuple, Optional

# ANSI Color codes for terminal styling
GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
BOLD = "\033[1m"
RESET = "\033[0m"

ALGORITHMS = {
    'md5': hashlib.md5,
    'sha1': hashlib.sha1,
    'sha256': hashlib.sha256,
    'sha512': hashlib.sha512
}

def calculate_file_hash(filepath: str, algo_name: str = 'sha256', chunk_size: int = 65536) -> str:
    """Calculates hash of a file in chunks to efficiently handle large files."""
    if algo_name not in ALGORITHMS:
        raise ValueError(f"Unsupported algorithm: {algo_name}. Supported: {list(ALGORITHMS.keys())}")
    
    hasher = ALGORITHMS[algo_name]()
    with open(filepath, 'rb') as f:
        while chunk := f.read(chunk_size):
            hasher.update(chunk)
    return hasher.hexdigest()

def verify_single_file(filepath: str, expected_hash: str, algo_name: str = 'sha256') -> bool:
    """Verifies if a single file matches the expected hash."""
    if not os.path.isfile(filepath):
        print(f"{RED}[FAIL] File not found: {filepath}{RESET}")
        return False
    
    calculated = calculate_file_hash(filepath, algo_name)
    expected_clean = expected_hash.strip().lower()
    
    print(f"\n{BOLD}--- File Integrity Check ---{RESET}")
    print(f"File Path   : {CYAN}{filepath}{RESET}")
    print(f"Algorithm   : {algo_name.upper()}")
    print(f"Calculated  : {calculated}")
    print(f"Expected    : {expected_clean}")
    
    if calculated == expected_clean:
        print(f"Status      : {GREEN}{BOLD}MATCH (contents equal the reference; trust depends on its source ✅){RESET}\n")
        return True
    else:
        print(f"Status      : {RED}{BOLD}MISMATCH (contents differ, or wrong reference hash or algorithm ❌){RESET}\n")
        return False

def generate_manifest(directory: str, output_file: str, algo_name: str = 'sha256'):
    """Generates a checksum manifest file (similar to sha256sum)."""
    print(f"{CYAN}Generating {algo_name.upper()} manifest for '{directory}'...{RESET}")
    entries = []
    
    for root, _, files in os.walk(directory):
        for file in sorted(files):
            full_path = os.path.join(root, file)
            rel_path = os.path.relpath(full_path, directory)
            try:
                file_hash = calculate_file_hash(full_path, algo_name)
                entries.append(f"{file_hash}  {rel_path}")
                print(f"  {file_hash[:16]}...  {rel_path}")
            except Exception as e:
                print(f"  {RED}Skipping {rel_path}: {e}{RESET}")
                
    with open(output_file, 'w', encoding='utf-8') as f:
        f.write("\n".join(entries) + "\n")
        
    print(f"{GREEN}Manifest created successfully at: {output_file}{RESET}")

def verify_manifest(manifest_file: str, base_dir: Optional[str] = None, algo_name: str = 'sha256'):
    """Verifies all files listed in a checksum manifest file."""
    if not os.path.isfile(manifest_file):
        print(f"{RED}Manifest file not found: {manifest_file}{RESET}")
        return
    
    if base_dir is None:
        base_dir = os.path.dirname(manifest_file) or "."
        
    print(f"{BOLD}Verifying manifest '{manifest_file}' using {algo_name.upper()}...{RESET}\n")
    
    passed = 0
    failed = 0
    missing = 0
    
    with open(manifest_file, 'r', encoding='utf-8') as f:
        lines = f.readlines()
        
    for line_num, line in enumerate(lines, 1):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
            
        parts = line.split(maxsplit=1)
        if len(parts) != 2:
            print(f"{YELLOW}Line {line_num}: Invalid syntax: '{line}'{RESET}")
            continue
            
        expected_hash, rel_path = parts
        rel_path = rel_path.lstrip('* ')  # sha256sum binary mode indicator strip
        full_path = os.path.join(base_dir, rel_path)
        
        if not os.path.exists(full_path):
            print(f"[{RED}MISSING{RESET}] {rel_path}")
            missing += 1
            continue
            
        try:
            calculated = calculate_file_hash(full_path, algo_name)
            if calculated.lower() == expected_hash.lower():
                print(f"[{GREEN} OK {RESET}]     {rel_path}")
                passed += 1
            else:
                print(f"[{RED}FAILED{RESET}] {rel_path} (Expected: {expected_hash[:12]}..., Got: {calculated[:12]}...)")
                failed += 1
        except Exception as e:
            print(f"[{RED}ERROR{RESET}]  {rel_path}: {e}")
            failed += 1

    print(f"\n{BOLD}Summary:{RESET} {GREEN}{passed} OK{RESET} | {RED}{failed} FAILED{RESET} | {YELLOW}{missing} MISSING{RESET}")

def main():
    parser = argparse.ArgumentParser(description="File Integrity Checker Demo (MD5 / SHA)")
    subparsers = parser.add_subparsers(dest="command", help="Sub-command to execute")
    
    # Hash single file command
    hash_parser = subparsers.add_parser("hash", help="Calculate hash of a file")
    hash_parser.add_argument("file", help="Path to file")
    hash_parser.add_argument("-a", "--algo", default="sha256", choices=["md5", "sha1", "sha256", "sha512"], help="Hash algorithm")
    hash_parser.add_argument("-e", "--expected", help="Expected hash string to verify against")
    
    # Generate manifest command
    gen_parser = subparsers.add_parser("generate", help="Generate a checksum manifest file")
    gen_parser.add_argument("dir", help="Directory to process")
    gen_parser.add_argument("-o", "--output", default="checksums.txt", help="Output file name")
    gen_parser.add_argument("-a", "--algo", default="sha256", choices=["md5", "sha1", "sha256", "sha512"])

    # Verify manifest command
    ver_parser = subparsers.add_parser("check", help="Check a manifest file against local files")
    ver_parser.add_argument("manifest", help="Manifest file path (e.g. checksums.txt)")
    ver_parser.add_argument("-d", "--dir", help="Base directory of files (defaults to manifest dir)")
    ver_parser.add_argument("-a", "--algo", default="sha256", choices=["md5", "sha1", "sha256", "sha512"])

    args = parser.parse_args()
    
    if args.command == "hash":
        if args.expected:
            verify_single_file(args.file, args.expected, args.algo)
        else:
            h = calculate_file_hash(args.file, args.algo)
            print(f"{BOLD}File:{RESET} {args.file}")
            print(f"{BOLD}{args.algo.upper()}:{RESET} {GREEN}{h}{RESET}")
    elif args.command == "generate":
        generate_manifest(args.dir, args.output, args.algo)
    elif args.command == "check":
        verify_manifest(args.manifest, args.dir, args.algo)
    else:
        # Default demo run if no args provided
        print(f"{BOLD}{CYAN}=== File Integrity Checker Demo ==={RESET}")
        print("Creating sample test files...")
        os.makedirs("sample_data", exist_ok=True)
        
        sample_path = "sample_data/confidential_document.txt"
        with open(sample_path, "w", encoding="utf-8") as f:
            f.write("Account Balance: $10,000,000\nAuthor: Alice\nStatus: Approved\n")
            
        print(f"Sample file created at: {sample_path}")
        md5_hash = calculate_file_hash(sample_path, 'md5')
        sha256_hash = calculate_file_hash(sample_path, 'sha256')
        
        print(f"\n{BOLD}Calculated Hashes for sample file:{RESET}")
        print(f"  MD5    : {CYAN}{md5_hash}{RESET}")
        print(f"  SHA256 : {CYAN}{sha256_hash}{RESET}")
        
        print(f"\n{BOLD}1. Verification test with authentic file:{RESET}")
        verify_single_file(sample_path, sha256_hash, 'sha256')
        
        print(f"{BOLD}2. Tamper Simulation: Modifying 1 character ('$10,000,000' -> '$00,000,000')...{RESET}")
        tampered_path = "sample_data/tampered_document.txt"
        with open(tampered_path, "w", encoding="utf-8") as f:
            f.write("Account Balance: $00,000,000\nAuthor: Alice\nStatus: Approved\n")
            
        tampered_sha256 = calculate_file_hash(tampered_path, 'sha256')
        print(f"Original SHA256 : {sha256_hash}")
        print(f"Tampered SHA256 : {tampered_sha256}")
        
        print(f"\n{BOLD}3. Verification test with tampered file against original expected hash:{RESET}")
        verify_single_file(tampered_path, sha256_hash, 'sha256')
        
        print(f"{BOLD}Use --help for CLI arguments!{RESET}")

if __name__ == "__main__":
    main()

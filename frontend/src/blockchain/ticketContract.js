import { BrowserProvider, Contract } from "ethers";
import ticketABI from "./TicketNFT.abi.json";

// Alamat TicketNFT di Sepolia, dikonfirmasi dari deployment kelompok.
export const TICKET_CONTRACT_ADDRESS =
  "0xbd5e16d7fe103a624d6426fa42f44baaf5553227";
export const SEPOLIA_CHAIN_ID = 11155111n;

export async function connectTicketContract() {
  if (!window.ethereum) {
    throw new Error("MetaMask tidak terdeteksi. Buka lewat Chrome dengan ekstensi MetaMask.");
  }

  const provider = new BrowserProvider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
  const network = await provider.getNetwork();
  if (network.chainId !== SEPOLIA_CHAIN_ID) {
    throw new Error("Jaringan MetaMask harus Ethereum Sepolia (Chain ID 11155111).");
  }

  const signer = await provider.getSigner();
  const account = await signer.getAddress();
  const contract = new Contract(TICKET_CONTRACT_ADDRESS, ticketABI, signer);
  return { provider, signer, account, contract };
}

export async function switchToSepolia() {
  if (!window.ethereum) throw new Error("MetaMask tidak terdeteksi.");
  await window.ethereum.request({
    method: "wallet_switchEthereumChain",
    params: [{ chainId: "0xaa36a7" }],
  });
}

export function explainError(error) {
  if (error?.code === 4001 || error?.code === "ACTION_REJECTED") {
    return "Transaksi atau koneksi dibatalkan di MetaMask.";
  }
  return error?.reason || error?.shortMessage || error?.info?.error?.message || error?.message || "Terjadi kesalahan yang belum diketahui.";
}


import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const TicketNFTModule = buildModule("TicketNFTModule", (m) => {
  const ticketNFT = m.contract("TicketNFT");

  return { ticketNFT };
});

export default TicketNFTModule;

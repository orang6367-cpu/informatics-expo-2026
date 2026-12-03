
 // SPDX-License-Identifier: MIT
 pragma solidity ^0.8.24;

 import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
 import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
 import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

 contract TicketNFT is ERC721URIStorage, Ownable {

     // Data acara
     struct EventInfo {
         string name;
         string location;
         uint256 eventDate;
         uint256 maxTickets;
         uint256 mintedTickets;
         bool exists;
     }

     uint256 public nextEventId = 1;
     uint256 public nextTokenId = 1;

     mapping(uint256 => EventInfo) private eventsById;
     mapping(uint256 => uint256) public ticketEventId;
     mapping(uint256 => bool) public used;
     mapping(address => bool) public verifiers;

     event EventCreated(uint256 indexed eventId, string name);
     event TicketMinted(
         uint256 indexed eventId,
         uint256 indexed tokenId,
         address indexed recipient
     );
     event TicketUsed(uint256 indexed tokenId, address indexed verifier);
     event VerifierUpdated(address indexed verifier, bool allowed);

     constructor()
         ERC721("Informatics Expo Ticket", "IEXPO")
         Ownable(msg.sender)
     {}

     // 1. Membuat acara
     function createEvent(
         string calldata name,
         string calldata location,
         uint256 eventDate,
         uint256 maxTickets
     ) external onlyOwner returns (uint256 eventId) {
         require(bytes(name).length > 0, "Nama acara kosong");
         require(maxTickets > 0, "Jumlah tiket harus positif");

         eventId = nextEventId++;

         eventsById[eventId] = EventInfo({
             name: name,
             location: location,
             eventDate: eventDate,
             maxTickets: maxTickets,
             mintedTickets: 0,
             exists: true
         });

         emit EventCreated(eventId, name);
     }

     // 2. Menerbitkan tiket NFT
     function mintTicket(
         address recipient,
         uint256 eventId,
         string calldata metadataURI
     ) external onlyOwner returns (uint256 tokenId) {
         EventInfo storage info = eventsById[eventId];

         require(info.exists, "Acara tidak ditemukan");
         require(
             info.mintedTickets < info.maxTickets,
             "Kuota tiket habis"
         );

         tokenId = nextTokenId++;

         ticketEventId[tokenId] = eventId;
         info.mintedTickets++;

         _safeMint(recipient, tokenId);
         _setTokenURI(tokenId, metadataURI);

         emit TicketMinted(eventId, tokenId, recipient);
     }

     // 3. Memeriksa status tiket
     function getTicketStatus(uint256 tokenId)
         external
         view
         returns (
             address ticketOwner,
             bool isUsed,
             uint256 eventId
         )
     {
         ticketOwner = ownerOf(tokenId);
         isUsed = used[tokenId];
         eventId = ticketEventId[tokenId];
     }

     // 4. Memvalidasi dan menggunakan tiket
     function validateAndUseTicket(uint256 tokenId) external {
         require(verifiers[msg.sender], "Hanya petugas");
         ownerOf(tokenId);
         require(!used[tokenId], "Tiket sudah digunakan");

         used[tokenId] = true;

         emit TicketUsed(tokenId, msg.sender);
     }

     // 5. Menambahkan atau menonaktifkan petugas
     function setVerifier(
         address verifier,
         bool allowed
     ) external onlyOwner {
         require(verifier != address(0), "Alamat tidak valid");

         verifiers[verifier] = allowed;

         emit VerifierUpdated(verifier, allowed);
     }

     // 6. Melihat informasi acara
     function getEventInfo(uint256 eventId)
         external
         view
         returns (
             string memory name,
             string memory location,
             uint256 eventDate,
             uint256 maxTickets,
             uint256 mintedTickets
         )
     {
         EventInfo storage info = eventsById[eventId];
         require(info.exists, "Acara tidak ditemukan");

         return (
             info.name,
             info.location,
             info.eventDate,
             info.maxTickets,
             info.mintedTickets
         );
     }
 }

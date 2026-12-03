
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { network } from "hardhat";

const { viem, networkHelpers } = await network.create();

describe("Pengujian Smart Contract TicketNFT", function () {

  async function setup() {
    const [admin, visitor, verifier, outsider] =
      await viem.getWalletClients();

    const ticket = await viem.deployContract("TicketNFT");

    // Tanggal dan kuota hanya contoh untuk pengujian
    await ticket.write.createEvent([
      "Informatics Expo 2026",
      "POLNES Samarinda",
      1790000000n,
      2n,
    ]);

    return { ticket, admin, visitor, verifier, outsider };
  }

  it("Admin berhasil membuat acara", async function () {
    const { ticket } = await networkHelpers.loadFixture(setup);

    const info = await ticket.read.getEventInfo([1n]);

    assert.equal(info[0], "Informatics Expo 2026");
    assert.equal(info[3], 2n);
  });

  it("Admin berhasil menerbitkan NFT unik", async function () {
    const { ticket, visitor } =
      await networkHelpers.loadFixture(setup);

    await ticket.write.mintTicket([
      visitor.account.address,
      1n,
      "ipfs://contoh-tiket-1",
    ]);

    await ticket.write.mintTicket([
      visitor.account.address,
      1n,
      "ipfs://contoh-tiket-2",
    ]);

    const owner = await ticket.read.ownerOf([1n]);
    const nextId = await ticket.read.nextTokenId();

    assert.equal(
  owner.toLowerCase(),
  visitor.account.address.toLowerCase()
);
    assert.equal(nextId, 3n);
  });

  it("Pengunjung tidak boleh menerbitkan NFT", async function () {
    const { ticket, visitor } =
      await networkHelpers.loadFixture(setup);

    await assert.rejects(
      ticket.write.mintTicket(
        [visitor.account.address, 1n, "ipfs://contoh"],
        { account: visitor.account }
      )
    );
  });

  it("Admin bisa mendaftarkan petugas", async function () {
    const { ticket, verifier } =
      await networkHelpers.loadFixture(setup);

    await ticket.write.setVerifier([
      verifier.account.address,
      true,
    ]);

    const allowed = await ticket.read.verifiers([
      verifier.account.address,
    ]);

    assert.equal(allowed, true);
  });

  it("Petugas bisa menggunakan tiket valid", async function () {
    const { ticket, visitor, verifier } =
      await networkHelpers.loadFixture(setup);

    await ticket.write.mintTicket([
      visitor.account.address,
      1n,
      "ipfs://contoh-tiket-1",
    ]);

    await ticket.write.setVerifier([
      verifier.account.address,
      true,
    ]);

    await ticket.write.validateAndUseTicket(
      [1n],
      { account: verifier.account }
    );

    const status = await ticket.read.getTicketStatus([1n]);

    assert.equal(status[1], true);
  });

  it("Tiket tidak boleh digunakan dua kali", async function () {
    const { ticket, visitor, verifier } =
      await networkHelpers.loadFixture(setup);

    await ticket.write.mintTicket([
      visitor.account.address,
      1n,
      "ipfs://contoh-tiket-1",
    ]);

    await ticket.write.setVerifier([
      verifier.account.address,
      true,
    ]);

    await ticket.write.validateAndUseTicket(
      [1n],
      { account: verifier.account }
    );

    await viem.assertions.revertWith(
      ticket.write.validateAndUseTicket(
        [1n],
        { account: verifier.account }
      ),
      "Tiket sudah digunakan"
    );
  });

  it("Pengguna biasa tidak bisa memvalidasi tiket", async function () {
    const { ticket, visitor, outsider } =
      await networkHelpers.loadFixture(setup);

    await ticket.write.mintTicket([
      visitor.account.address,
      1n,
      "ipfs://contoh-tiket-1",
    ]);

    await viem.assertions.revertWith(
      ticket.write.validateAndUseTicket(
        [1n],
        { account: outsider.account }
      ),
      "Hanya petugas"
    );
  });

  it("Tiket melebihi kuota harus ditolak", async function () {
    const { ticket, visitor } =
      await networkHelpers.loadFixture(setup);

    await ticket.write.mintTicket([
      visitor.account.address, 1n, "ipfs://tiket-1"
    ]);

    await ticket.write.mintTicket([
      visitor.account.address, 1n, "ipfs://tiket-2"
    ]);

    await viem.assertions.revertWith(
      ticket.write.mintTicket([
        visitor.account.address, 1n, "ipfs://tiket-3"
      ]),
      "Kuota tiket habis"
    );
  });

});
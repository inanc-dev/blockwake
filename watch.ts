import { createPublicClient, formatEther, http, parseEther } from "viem";
import { mainnet } from "viem/chains";

const minimumEth = process.argv[2] ?? "10";
const minimum = parseEther(minimumEth);

const client = createPublicClient({
  chain: mainnet,
  transport: http(process.env.RPC_URL ?? "https://ethereum-rpc.publicnode.com"),
});

console.log(`Watching for transactions of ${minimumEth} ETH or more (Ctrl+C to stop)`);

client.watchBlocks({
  includeTransactions: true,
  emitMissed: true,
  onBlock: (block) => {
    const large = block.transactions.filter((tx) => tx.value >= minimum);
    console.log(
      `\nBlock ${block.number}: ${block.transactions.length} transactions, ${large.length} matched`,
    );
    for (const tx of large) {
      console.log(`  ${formatEther(tx.value)} ETH  ${tx.from} -> ${tx.to ?? "(new contract)"}`);
    }
  },
  onError: (error) => console.error("Error:", error.message),
});

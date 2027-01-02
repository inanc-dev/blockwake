# Blockwake

A live view of ETH, USDT, USDC and WBTC moving on Ethereum. Every block leaves a wake of transfers behind it; Blockwake shows them as they happen, puts exchange names on known wallets and lets you follow the addresses you care about.

**Live site: [blockwake.onrender.com](https://blockwake.onrender.com)**

![Live feed](docs/live-feed.png)

## Features

- **Live feed** of successful transfers, block by block, with their value in USD. Transfers worth 1,000 ETH or more stand out.
- **Exchange labels** for 794 wallets of 19 exchanges, including Binance, Coinbase, OKX, Kraken and Paribu.
- **Search and filters** by address, transaction hash, block number, exchange name or amount range.
- **Address pages** with the balance and history of each coin, filtered by direction and amount, sorted by date or size.
- **Watchlist** with in-app alerts, desktop notifications and separate sounds for incoming and outgoing transfers. Each address has its own rule for direction and dollar range.
- **English and Turkish**, on desktop and mobile.

There is no wallet connection, account or database. The watchlist stays in the browser.

![Address history](docs/address-history.png)

## Getting started

You need Node.js 22 or newer. No API keys are required.

```bash
git clone https://github.com/inanc-dev/blockwake.git
cd blockwake
npm install
npm run dev
```

Then open http://localhost:3000.

| Command             | What it does                              |
| ------------------- | ----------------------------------------- |
| `npm run dev`       | Development server                        |
| `npm run build`     | Production build                          |
| `npm start`         | Serve the production build on `127.0.0.1` |
| `npm test`          | Unit tests                                |
| `npm run typecheck` | TypeScript check                          |
| `npm run watch 50`  | Print transfers of 50 ETH or more as text |

Settings and hosting are covered in [Configuration and deployment](docs/deployment.md).

## How it works

Built with Next.js, React, TypeScript and [viem](https://viem.sh). Charts, backgrounds and the stone that identifies each address are drawn in SVG by the app itself.

```mermaid
flowchart LR
  RPC[Ethereum RPC] --> Feed[Block feed]
  Price[Coinbase, Chainlink] --> Feed
  Feed -- server-sent events --> Browser
  History[Routescan] --> API[Address API]
  RPC --> API
  API --> Browser
```

- **One poller for everyone.** The server reads each block once and shares it over server-sent events, so RPC usage does not grow with traffic. In a local test, a new block reached 1,000 open connections within 40 ms. Polling stops when nobody is connected.
- **Reorgs.** When the parent hash of a new block does not match, the poller walks back and replaces the blocks that were reorganised.
- **Failed transactions.** A transaction can be included in a block and still fail. Receipts are checked, so failed transfers never reach the feed.
- **Tokens.** Token transfers are read from the same receipts and cost no extra RPC calls. Money that only passes through an address in a swap is not added to the block total.
- **Limits.** History requests go through a queue and a short cache to stay within the free limit of the API, and each visitor is rate limited.
- **Prices** come from Coinbase, with Chainlink on mainnet as a fallback for ETH and WBTC. The WBTC chart shows Bitcoin.

The main pieces are in [`lib/block-feed.ts`](lib/block-feed.ts), [`lib/history.ts`](lib/history.ts) and [`components/useHistory.ts`](components/useHistory.ts).

## Limitations

- For ETH only direct transfers are covered. ETH moved inside contract calls is not listed, so a balance can change without a matching row.
- Alerts arrive while the site is open in a tab. Transfers missed in the meantime are added to the watchlist afterwards from the last 1,000 transactions and 1,000 token transfers of each address.
- The watchlist keeps 100 transfers for each address. When it is full, those outside the alert rule make room first.
- Dollar values use the current price, not the price at the time of the transfer.

## Label sources

Labels live in [`lib/exchanges.json`](lib/exchanges.json) and were put together from:

- Binance's published proof-of-reserves addresses
- [dawsbot/eth-labels](https://github.com/dawsbot/eth-labels) and [brianleect/etherscan-labels](https://github.com/brianleect/etherscan-labels), both MIT licensed ([notices](THIRD_PARTY_NOTICES.md))
- the exchange wallet lists in [DefiLlama-Adapters](https://github.com/DefiLlama/DefiLlama-Adapters)
- press coverage for one Robinhood address
- name tags on Etherscan for eight addresses found while checking large exchange transfers

They are not equally certain. Many rest on public labels and on-chain links between wallets rather than on a statement from the exchange, and the evidence for BtcTurk is the weakest. Treat a label as a hint, not as proof of ownership.

## License

[MIT](LICENSE)

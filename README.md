# Blockwake

A live view of ETH moving on Ethereum. Every block leaves a wake of transfers behind it; Blockwake shows them as they happen, puts exchange names on known wallets and lets you follow the addresses you care about.

![Live feed](docs/live-feed.png)

## Features

- **Live feed** of successful transfers, block by block, with amounts in the coin and USD. Transfers worth 1,000 ETH or more stand out.
- **Eleven coins**: ETH, USDT, USDC, WBTC, DAI, LINK, UNI, AAVE, ONDO, SHIB and PEPE. Pick one and the feed, the price chart and the flows follow it.
- **Exchange flows** show how much of the coin went into and out of each exchange during the last hour or day.
- **Transaction details** with the function that was called, its parameters, the events, the tokens that moved, gas and the digital signature.
- **Exchange labels** for 794 wallets of 19 exchanges, including Binance, Coinbase, OKX, Kraken and Paribu.
- **Search and filters** by address, transaction hash, block number, exchange name or amount range.
- **Address pages** with balance and transaction history, filtered by direction and amount, sorted by date or size.
- **Watchlist** with in-app alerts, desktop notifications and separate sounds for incoming and outgoing transfers.

There is no wallet connection, account or database. The watchlist stays in the browser.

![Address history](docs/address-history.png)

## Running it

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. No API keys are required.

| Command             | What it does                                                 |
| ------------------- | ------------------------------------------------------------ |
| `npm run dev`       | Development server                                           |
| `npm run build`     | Production build                                             |
| `npm start`         | Serve the production build on `127.0.0.1`                    |
| `npm test`          | Unit tests                                                   |
| `npm run typecheck` | TypeScript check                                             |
| `npm run watch 50`  | Print transactions of 50 ETH or more to the terminal instead |

### Configuration

All settings are optional. Copy `.env.example` to `.env.local` to change them.

| Variable                 | Default                               | Purpose                                            |
| ------------------------ | ------------------------------------- | -------------------------------------------------- |
| `RPC_URL`                | `https://ethereum-rpc.publicnode.com` | Ethereum JSON-RPC endpoint                         |
| `HISTORY_API_URL`        | Routescan                             | Any Etherscan-compatible API                       |
| `HISTORY_API_KEY`        |                                       | Key for that API                                   |
| `SITE_URL`               | `http://localhost:3000`               | Public address, used for share previews            |
| `CLIENT_IP_HEADER`       | `x-forwarded-for`                     | Header with the visitor's address, for rate limits |
| `MAX_STREAMS_PER_CLIENT` | `10`                                  | Open live feeds for one visitor                    |
| `MAX_STREAMS`            | `1000`                                | Open live feeds in total                           |
| `FEED_ALWAYS_ON`         | `false`                               | Read blocks even while nobody is connected         |
| `VISITOR_RPC_PER_MINUTE` | `1200`                                | RPC calls a minute for lookups, 10% per visitor    |

The live feed keeps a connection open to each visitor, so the app needs a host that runs a long-lived Node.js process.

### Putting it online

Always run the app behind a proxy that passes on the visitor's address. Without one, visitors can invent an address and get around the rate limits, which is why `npm start` only accepts connections from the same machine. With nginx:

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_set_header X-Forwarded-For $remote_addr;
}
```

If the proxy does not send the header, all visitors share one set of limits.

On a container host whose own proxy sets the header, start the app with `npx next start -H 0.0.0.0` and make sure it can only be reached through that proxy.

## How it works

```mermaid
flowchart LR
  RPC[Ethereum RPC] --> Feed[Block feed]
  Price[Coinbase, Chainlink] --> Feed
  Signatures[Sourcify] --> API
  Feed -- server-sent events --> Browser
  History[Routescan] --> API[Address API]
  RPC --> API
  API --> Browser
```

- One poller on the server reads new blocks and shares them with every visitor over server-sent events, so RPC usage does not grow with traffic. It stops when nobody is connected.
- When the parent hash of a new block does not match, the poller walks back and replaces the blocks that were reorganised.
- A transaction can be included in a block and still fail. Receipts are checked so failed transfers never reach the feed.
- Token transfers are read from the same receipts, so following more coins costs no extra RPC calls. All coins share one stream, which lets the browser check the watchlist without telling the server about it.
- Exchange flows are added up in memory from the blocks the server has seen. They start at zero after a restart and pause while nobody is connected, unless `FEED_ALWAYS_ON` is `true`.
- Names of functions and events come from the [Sourcify signature database](https://docs.sourcify.dev/docs/repository/signature-database/). Only the signature hashes are sent there, and an answer is used only if it hashes back to them.
- History requests go through a queue and a short cache to stay within the free limit of the API, and each client is rate limited.
- Prices come from Coinbase, with the Chainlink feed on mainnet as a fallback for ETH. WBTC uses the price of BTC.

The main pieces are in [`lib/block-feed.ts`](lib/block-feed.ts), [`lib/flows.ts`](lib/flows.ts), [`lib/assets.ts`](lib/assets.ts), [`lib/history.ts`](lib/history.ts) and [`components/useHistory.ts`](components/useHistory.ts).

## Limitations

- For ETH only direct transfers are covered. ETH moved inside contract calls is not listed, so a balance can change without a matching row, and exchange flows miss it as well.
- Coins are followed on Ethereum only. The history and balance on address pages cover ETH, not tokens.
- Exchange flows count labelled wallets only, so they are a lower bound and not the full picture.
- Alerts arrive while the site is open in a tab.
- Dollar values use the current price, not the price at the time of the transfer.

## Label sources

Labels live in [`lib/exchanges.json`](lib/exchanges.json) and were put together from:

- Binance's published proof-of-reserves addresses
- [dawsbot/eth-labels](https://github.com/dawsbot/eth-labels) and [brianleect/etherscan-labels](https://github.com/brianleect/etherscan-labels), both MIT licensed ([notices](THIRD_PARTY_NOTICES.md))
- the exchange wallet lists in [DefiLlama-Adapters](https://github.com/DefiLlama/DefiLlama-Adapters)
- press coverage for one Robinhood address

They are not equally certain. Many rest on public labels and on-chain links between wallets rather than on a statement from the exchange, and the evidence for BtcTurk is the weakest. Treat a label as a hint, not as proof of ownership.

## License

[MIT](LICENSE)

# Configuration and deployment

## Settings

Every setting is optional. Copy `.env.example` to `.env.local` to change them.

| Variable                 | Default                               | Purpose                                            |
| ------------------------ | ------------------------------------- | -------------------------------------------------- |
| `RPC_URL`                | `https://ethereum-rpc.publicnode.com` | Ethereum JSON-RPC endpoint                         |
| `HISTORY_API_URL`        | Routescan                             | Any Etherscan-compatible API                       |
| `HISTORY_API_KEY`        |                                       | Key for that API                                   |
| `SITE_URL`               | `http://localhost:3000`               | Public address, used for share previews            |
| `CLIENT_IP_HEADER`       | `x-forwarded-for`                     | Header with the visitor's address, for rate limits |
| `MAX_STREAMS_PER_CLIENT` | `10`                                  | Open live feeds for one visitor                    |
| `MAX_STREAMS`            | `1000`                                | Open live feeds in total                           |
| `VISITOR_RPC_PER_MINUTE` | `1200`                                | RPC calls a minute for lookups, 10% per visitor    |
| `FEEDBACK_WEBHOOK_URL`   |                                       | Discord webhook, turns on the feedback form        |

## Hosting

The live feed keeps a connection open to each visitor, so the app needs a host that runs a long-lived Node.js process.

Always run it behind a proxy that passes on the visitor's address. Without one, visitors can invent an address and get around the rate limits, which is why `npm start` only accepts connections from the same machine. With nginx:

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_set_header X-Forwarded-For $remote_addr;
}
```

If the proxy does not send the header, all visitors share one set of limits.

On a container host whose own proxy sets the header, start the app with `npx next start -H 0.0.0.0` and make sure it can only be reached through that proxy.

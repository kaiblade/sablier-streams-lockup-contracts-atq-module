import fetch from "node-fetch";
import { ContractTag, ITagService } from "atq-types";

const SUBGRAPH_URLS: Record<string, { decentralized: string }> = {
  // All endpoints below correspond to the official Sablier Streams' subgraphs listed here: https://docs.sablier.com/api/streams/indexers#the-graph
  
  // Base
  "8453": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmZsrEiauS1BMbDhewgLGHFyifaswXU8wewTeg8bt8mmCR",
  },
  // Polygon
  "137": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmeEbee93pshHZipksG5cMLvxAxxQBJxJgEvqeFuPbEc7J",
  },
  // Arbitrum
  "42161": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmPoNYFEfV16EsLxTt536b9ZXN96HjWY1XzVa3cF76vEha",
  },
  // Avalanche
  "43114": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmQLxRRSjYiNHAJ89ntpkPzoy5gpAUix1zxsdM3w19kDVd",
  },
  // BSC
  "56": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmRpqUn3uV1T2FAzbwuQ63FQCmMXoK2BaqpGUsrAHFV2Vt",
  },
  // Ethereum
  "1": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmetnkJY8Cjni7jPkmWzYRyV72uVHyQgtzhQZVNxLFtDeW",
  },
  // Gnosis
  "100": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmXTR4qGb55RwLqqFWfajYJCz4mce8Eoiq8CrhSHqPx3LZ",
  },
  // Linea
  "59144": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmTfBKWiEK6tR9G648NeEqwvfDJ9xpA8Kv3eCAZ6Ld7Q8e",
  },
  // Optimism
  "10": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmNZyoAYk6vpchLpEmUd28qr7q4N69sWQTSjUdDbn5S4B9",
  },
  // Scroll
  "534352": {
    decentralized:
      "https://gateway-arbitrum.network.thegraph.com/api/[api-key]/deployments/id/QmeftDgmeHsM5RBZqcrfkRkLH9YBdfBSrou4jsmNAHY9MD",
  },
};

const PROTOCOL_NETWORKS: Record<string, { network: string }> = {
  "8453": {
    network:
      "Base",
  },
  "137": {
    network:
      "Polygon Mainnet",
  },
  "42161": {
    network:
      "Arbitrum One",
  },
  "43114": {
    network:
      "Avalanche C-Chain",
  },
  "56": {
    network:
      "BSC",
  },
  "1": {
    network:
      "Ethereum Mainnet",
  },
  "100": {
    network:
      "Gnosis",
  },
  "59144": {
    network:
      "Linea",
  },
  "10": {
    network:
      "OP Mainnet",
  },
  "534352": {
    network:
      "Scroll",
  },
};

interface Contracts {
  address: string;
  alias: string;
  category: string;
}

interface GraphQLData {
  contracts: Contracts[];
}

interface GraphQLResponse {
  data?: GraphQLData;
  errors?: { message: string }[];
}

// defining headers for query
const headers: Record<string, string> = {
  "Content-Type": "application/json",
  Accept: "application/json",
};

const GET_CONTRACTS_QUERY = `
  query GetContracts($lastAddress: Bytes!) {
    contracts(
      first: 1000,
      orderBy: address,
      orderDirection: asc,
      where: { address_gt: $lastAddress, category: "Lockup"}
    ) {
      address
      alias
      category
    }
  }
`;

function isError(e: unknown): e is Error {
  return (
    typeof e === "object" &&
    e !== null &&
    "message" in e &&
    typeof (e as Error).message === "string"
  );
}

const camelCaseToSpaced = (input: string): string => {
  // This regular expression finds all occurrences where a lowercase letter or a number is directly followed by an uppercase letter and inserts a space between them.
  return input.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
};

async function fetchData(
  subgraphUrl: string,
  lastAddress: string
): Promise<Contracts[]> {
  const response = await fetch(subgraphUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      query: GET_CONTRACTS_QUERY,
      variables: { lastAddress },
    }),
  });

  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`);
  }

  const result = (await response.json()) as GraphQLResponse;
  if (result.errors) {
    console.error(`GraphQL query failed with ${result.errors.length} error(s)`);
    throw new Error(
      "GraphQL query failed - check network connectivity and API key"
    );
  }
  if (!result.data || !result.data.contracts) {
    throw new Error("No contracts data found.");
  }
  return result.data.contracts;
}

function prepareUrl(chainID: string, apiKey: string): string {
  const urls = SUBGRAPH_URLS[chainID];
  if (!urls || isNaN(Number(chainID))) {
    const supportedChainIDs = Object.keys(SUBGRAPH_URLS).join(", ");

    throw new Error(
      `Unsupported or invalid Chain ID provided: ${chainID}. Only the following values are accepted: ${supportedChainIDs}`
    );
  }
  return urls.decentralized.replace("[api-key]", encodeURIComponent(apiKey));
}

function truncateString(text: string, maxLength: number) {
  if (text.length > maxLength) {
    return text.substring(0, maxLength - 3) + "..."; // Subtract 3 for the ellipsis
  }
  return text;
}

function containsHtmlOrMarkdown(text: string): boolean {
  // Enhanced security validation
  const patterns = [
    /<[^>]+>/, // HTML tags
    /javascript:/i, // JavaScript protocol
    /data:/i, // Data protocol
    /vbscript:/i, // VBScript protocol
    /on\w+\s*=/i, // Event handlers (onclick, onload, etc.)
    /<script/i, // Script tags
    /&\w+;/, // HTML entities
    /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/, // Control characters
  ];

  return patterns.some((pattern) => pattern.test(text));
}

function isValidAddress(address: string): boolean {
  // Ethereum address validation: 42 chars, starts with 0x, hex only
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

// Local helper function used by returnTags
function transformcontractsToTags(
  chainID: string,
  contracts: Contracts[]
): ContractTag[] {
  const validContracts: Contracts[] = [];

  contracts.forEach((contract) => {
    const contractAliasInvalid =
      containsHtmlOrMarkdown(contract.alias) || !contract.alias;

    const contractCategoryInvalid =
      containsHtmlOrMarkdown(contract.category) || !contract.category;
  
    const addressInvalid = !isValidAddress(contract.address);


    if (
      contractAliasInvalid ||
      contractCategoryInvalid ||
      addressInvalid 
    ) {
      console.log(
        `Contract rejected due to invalid content. Contract address: ${contract.address?.substring(
          0,
          10
        )}...`
      );
    } else {
      validContracts.push(contract);
    }
  });

  return validContracts.map((contract) => {
    // Public Name Tag must be at most 50 characters; we reserve 9 chars for " Contract" 
    const maxContractNameLength = 41;
    const truncatedContractName = truncateString(contract.alias, maxContractNameLength);
    
    return {
      "Contract Address": `eip155:${chainID}:${contract.address}`,
      "Public Name Tag": `${truncatedContractName} Contract`,
      "Project Name": `Sablier Streams`,
      "UI/Website Link": "https://sablier.com/",
      "Public Note":  `Sablier Streams' ${contract.alias} ${contract.category} contract on ${PROTOCOL_NETWORKS[chainID].network} network`
    };

  });
  
}

// The main logic for this module
class TagService implements ITagService {
  // Using an arrow function for returnTags
  returnTags = async (
    chainID: string,
    apiKey: string
  ): Promise<ContractTag[]> => {
    // For bytes-based cursor values (e.g. IDs) we must start with a valid minimal value (zero address)
    let lastAddress: string = "0x0000000000000000000000000000000000000000";
    let allTags: ContractTag[] = [];
    let isMore = true;

    const url = prepareUrl(chainID, apiKey);

    while (isMore) {
      try {
        const contracts = await fetchData(url, lastAddress);
        allTags.push(...transformcontractsToTags(chainID, contracts));

        isMore = contracts.length === 1000;
        if (isMore) {
          lastAddress = contracts[contracts.length - 1].address;
        }
      } catch (error) {
        if (isError(error)) {
          console.error(`An error occurred: ${error.message}`);
          throw new Error(`Failed fetching data: ${error}`); // Propagate a new error with more context
        } else {
          console.error("An unknown error occurred.");
          throw new Error(
            "An unknown error occurred during fetch operation."
          ); // Throw with a generic error message if the error type is unknown
        }
      }
    }
    return allTags;
  };
}

// Creating an instance of TagService
const tagService = new TagService();

// Exporting the returnTags method directly
export const returnTags = tagService.returnTags;

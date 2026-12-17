import type {
  IDataObject,
  IExecuteFunctions,
  IHttpRequestMethods,
  IHttpRequestOptions,
  ILoadOptionsFunctions,
  INodeExecutionData,
  INodeListSearchResult,
  INodeType,
  INodeTypeDescription,
  JsonObject,
} from "n8n-workflow";
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from "n8n-workflow";

const API_BASE_URL = "https://api.mockuuups.studio/v1";

function credentialTypeFor(auth: string): "mockuuupsOAuth2Api" | "mockuuupsApi" {
  return auth === "oAuth2" ? "mockuuupsOAuth2Api" : "mockuuupsApi";
}

async function apiRequest(
  ctx: IExecuteFunctions | ILoadOptionsFunctions,
  method: IHttpRequestMethods,
  endpoint: string,
  options: Partial<IHttpRequestOptions> = {},
): Promise<unknown> {
  const auth = ctx.getNodeParameter("authentication", 0, "apiKey") as string;
  const credType = credentialTypeFor(auth);
  return ctx.helpers.httpRequestWithAuthentication.call(ctx, credType, {
    method,
    url: `${API_BASE_URL}${endpoint}`,
    json: true,
    ...options,
  });
}

async function uploadBinaryProperty(
  ctx: IExecuteFunctions,
  itemIndex: number,
  binaryPropertyName: string,
): Promise<{
  id: string;
  contentType: string;
  bytes: number;
  width?: number;
  height?: number;
  expiresAt: string;
}> {
  const binaryData = ctx.helpers.assertBinaryData(itemIndex, binaryPropertyName);
  const buffer = await ctx.helpers.getBinaryDataBuffer(itemIndex, binaryPropertyName);
  const contentType = binaryData.mimeType || "image/png";

  const uploaded = (await apiRequest(ctx, "POST", "/uploads", {
    body: buffer,
    headers: {
      "Content-Type": contentType,
    },
    json: false,
  })) as string | Record<string, unknown>;

  return (typeof uploaded === "string" ? JSON.parse(uploaded) : uploaded) as {
    id: string;
    contentType: string;
    bytes: number;
    width?: number;
    height?: number;
    expiresAt: string;
  };
}

export class Mockuuups implements INodeType {
  description: INodeTypeDescription = {
    displayName: "Mockuuups Studio",
    name: "mockuuups",
    icon: {
      light: "file:mockuuups.svg",
      dark: "file:mockuuups.dark.svg",
    },
    group: ["transform"],
    version: 1,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description: "Render realistic mockups from images, binary files, or live website screenshots",
    defaults: {
      name: "Mockuuups Studio",
    },
    usableAsTool: true,
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: "mockuuupsApi",
        required: true,
        displayOptions: { show: { authentication: ["apiKey"] } },
      },
      {
        name: "mockuuupsOAuth2Api",
        required: true,
        displayOptions: { show: { authentication: ["oAuth2"] } },
      },
    ],
    properties: [
      {
        displayName: "Authentication",
        name: "authentication",
        type: "options",
        options: [
          { name: "API Key", value: "apiKey" },
          { name: "OAuth2", value: "oAuth2" },
        ],
        default: "apiKey",
      },
      {
        displayName: "Resource",
        name: "resource",
        type: "options",
        noDataExpression: true,
        options: [
          { name: "Render", value: "render" },
          { name: "Mockup", value: "mockup" },
          { name: "Upload", value: "upload" },
          { name: "Account", value: "account" },
        ],
        default: "render",
      },

      // --- Render operations ---
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["render"] } },
        options: [
          { name: "Render Mockup", value: "create", action: "Render a mockup" },
          { name: "Get", value: "get", action: "Get a render by ID" },
          { name: "Get Many", value: "getMany", action: "Get many renders" },
        ],
        default: "create",
      },
      {
        displayName: "Mockup",
        name: "mockup",
        type: "resourceLocator",
        default: { mode: "list", value: "" },
        required: true,
        displayOptions: { show: { resource: ["render"], operation: ["create"] } },
        modes: [
          {
            displayName: "From List",
            name: "list",
            type: "list",
            placeholder: "Search mockups...",
            typeOptions: {
              searchListMethod: "searchMockups",
              searchable: true,
            },
          },
          {
            displayName: "By ID",
            name: "id",
            type: "string",
            placeholder: "YXpoZdyRLAKQHgQA",
          },
        ],
      },
      {
        displayName: "Content Source",
        name: "contentType",
        type: "options",
        required: true,
        description:
          "How to supply your design. Image URL, Binary File, and Upload ID cost no extra credits; Website Screenshot adds +1 credit.",
        displayOptions: { show: { resource: ["render"], operation: ["create"] } },
        options: [
          { name: "Image URL (Included)", value: "image" },
          { name: "Website Screenshot (+1 Credit, Paid Plan)", value: "screenshot" },
          { name: "Binary File — Auto-Upload (Included)", value: "binary" },
          { name: "Uploaded Image ID (Included)", value: "upload" },
        ],
        default: "image",
      },
      {
        displayName: "Image URL",
        name: "contentUrl",
        type: "string",
        required: true,
        default: "",
        placeholder: "https://example.com/screenshot.png",
        displayOptions: {
          show: {
            resource: ["render"],
            operation: ["create"],
            contentType: ["image", "screenshot"],
          },
        },
      },
      {
        displayName: "Input Binary Field",
        name: "binaryPropertyName",
        type: "string",
        required: true,
        default: "data",
        description:
          "Name of the incoming binary property containing the image (PNG, JPEG, WebP, or AVIF)",
        displayOptions: {
          show: { resource: ["render"], operation: ["create"], contentType: ["binary"] },
        },
      },
      {
        displayName: "Upload ID",
        name: "uploadId",
        type: "string",
        required: true,
        default: "",
        placeholder: "upl_...",
        displayOptions: {
          show: { resource: ["render"], operation: ["create"], contentType: ["upload"] },
        },
      },
      {
        displayName: "Output Destination",
        name: "destination",
        type: "options",
        required: true,
        displayOptions: { show: { resource: ["render"], operation: ["create"] } },
        options: [
          { name: "Mockup Delivery CDN (URLs)", value: "cdn" },
          { name: "Binary File (Direct Download)", value: "response" },
          { name: "Custom Storage", value: "custom" },
        ],
        default: "cdn",
      },
      {
        displayName: "Output Binary Field",
        name: "outputBinaryPropertyName",
        type: "string",
        required: true,
        default: "data",
        displayOptions: {
          show: { resource: ["render"], operation: ["create"], destination: ["response"] },
        },
      },
      {
        displayName: "Storage ID",
        name: "storageId",
        type: "string",
        required: true,
        default: "",
        displayOptions: {
          show: { resource: ["render"], operation: ["create"], destination: ["custom"] },
        },
      },
      {
        displayName: "Options",
        name: "options",
        type: "collection",
        placeholder: "Add Option",
        default: {},
        displayOptions: { show: { resource: ["render"], operation: ["create"] } },
        options: [
          {
            displayName: "CDN Expiration",
            name: "cdnExpiration",
            type: "options",
            description:
              "1 day is included on all plans (including Free Trial). Longer retention requires a paid CDN plan.",
            options: [
              { name: "1 Day (Included, All Plans)", value: "1 day" },
              { name: "7 Days (Paid CDN Plan)", value: "7 days" },
              { name: "30 Days (Paid CDN Plan)", value: "30 days" },
              { name: "Never Expire (Paid CDN Plan)", value: "never" },
            ],
            default: "1 day",
          },
          {
            displayName: "Format",
            name: "format",
            type: "options",
            description: "Output image format. PNG preserves transparency; JPEG/WebP are smaller.",
            options: [
              { name: "PNG", value: "image/png" },
              { name: "JPEG", value: "image/jpeg" },
              { name: "WebP", value: "image/webp" },
              { name: "AVIF", value: "image/avif" },
            ],
            default: "image/png",
          },
          {
            displayName: "Metadata Tag",
            name: "meta",
            type: "string",
            default: "",
          },
          {
            displayName: "Render Mode",
            name: "mode",
            type: "options",
            description:
              "Synchronous waits for the finished render; Asynchronous returns immediately",
            options: [
              { name: "Synchronous (Recommended)", value: "sync" },
              { name: "Asynchronous", value: "async" },
            ],
            default: "sync",
          },
          {
            displayName: "Size",
            name: "size",
            type: "options",
            description:
              "Longest edge in pixels. Standard 1000px uses 1 credit on all plans; High-Res options add +1 credit and require a paid plan.",
            options: [
              { name: "Standard — 1000px (Included, 1 Credit)", value: 1000 },
              { name: "High-Res — 2000px (+1 Credit, Paid Plan)", value: 2000 },
              { name: "Ultra High-Res — 4000px (+1 Credit, Paid Plan)", value: 4000 },
              { name: "Original Resolution — up to 8K (+1 Credit, Paid Plan)", value: 0 },
            ],
            default: 1000,
          },
          {
            displayName: "Storage Folder",
            name: "storageFolder",
            type: "string",
            default: "",
          },
          {
            displayName: "Trim Transparent Background",
            name: "trim",
            type: "boolean",
            description: "Whether to crop away empty transparent padding around isolated mockups",
            default: false,
          },
          {
            displayName: "Webhook URL",
            name: "webhook",
            type: "string",
            default: "",
          },
        ],
      },
      {
        displayName: "Render ID",
        name: "renderId",
        type: "string",
        required: true,
        default: "",
        displayOptions: { show: { resource: ["render"], operation: ["get"] } },
      },
      {
        displayName: "Limit",
        name: "limit",
        type: "number",
        description: "Max number of results to return",
        typeOptions: { minValue: 1, maxValue: 100 },
        default: 50,
        displayOptions: { show: { resource: ["render"], operation: ["getMany"] } },
      },
      {
        displayName: "Filters",
        name: "filters",
        type: "collection",
        placeholder: "Add Filter",
        default: {},
        displayOptions: { show: { resource: ["render"], operation: ["getMany"] } },
        options: [
          {
            displayName: "State",
            name: "state",
            type: "options",
            options: [
              { name: "All", value: "" },
              { name: "Pending", value: "pending" },
              { name: "Success", value: "success" },
              { name: "Error", value: "error" },
            ],
            default: "",
          },
          {
            displayName: "Metadata",
            name: "meta",
            type: "string",
            default: "",
          },
        ],
      },

      // --- Mockup operations ---
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["mockup"] } },
        options: [
          { name: "Search", value: "search", action: "Search mockups" },
          { name: "Get", value: "get", action: "Get a mockup by ID" },
          { name: "List Devices", value: "listDevices", action: "List device categories" },
        ],
        default: "search",
      },
      {
        displayName: "Filters",
        name: "mockupFilters",
        type: "collection",
        placeholder: "Add Filter",
        default: {},
        displayOptions: { show: { resource: ["mockup"], operation: ["search"] } },
        options: [
          {
            displayName: "Device Slug",
            name: "device",
            type: "string",
            default: "",
            placeholder: "iphone-16-pro",
          },
          {
            displayName: "Limit",
            name: "limit",
            type: "number",
            description: "Max number of results to return",
            typeOptions: { minValue: 1, maxValue: 100 },
            default: 50,
          },
          {
            displayName: "Search Query",
            name: "query",
            type: "string",
            default: "",
            placeholder: "laptop on wooden desk",
          },
        ],
      },
      {
        displayName: "Mockup ID",
        name: "mockupId",
        type: "string",
        required: true,
        default: "",
        displayOptions: { show: { resource: ["mockup"], operation: ["get"] } },
      },

      // --- Upload operations ---
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["upload"] } },
        options: [
          { name: "Upload Image", value: "uploadImage", action: "Upload an image for rendering" },
        ],
        default: "uploadImage",
      },
      {
        displayName: "Input Binary Field",
        name: "uploadBinaryProperty",
        type: "string",
        required: true,
        default: "data",
        displayOptions: { show: { resource: ["upload"], operation: ["uploadImage"] } },
      },

      // --- Account operations ---
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["account"] } },
        options: [{ name: "Get", value: "get", action: "Get developer account & credits" }],
        default: "get",
      },
    ],
  };

  methods = {
    listSearch: {
      async searchMockups(
        this: ILoadOptionsFunctions,
        filter?: string,
        paginationToken?: string,
      ): Promise<INodeListSearchResult> {
        const page = paginationToken ? Number(paginationToken) : 1;
        const qs: IDataObject = { page, limit: 50 };
        if (filter && filter.trim()) {
          qs.q = filter.trim();
        }
        const res = (await apiRequest(this, "GET", "/mockups", { qs })) as {
          pages?: number;
          mockups?: Array<{ id: string; title?: string }>;
        };
        const results = (res.mockups || []).map((m) => ({
          name: m.title || m.id,
          value: m.id,
        }));
        const nextPaginationToken =
          typeof res.pages === "number" && page < res.pages ? String(page + 1) : undefined;
        return { results, paginationToken: nextPaginationToken };
      },
    },
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      try {
        const resource = this.getNodeParameter("resource", i) as string;
        const operation = this.getNodeParameter("operation", i) as string;

        if (resource === "render" && operation === "create") {
          const mockup = this.getNodeParameter("mockup", i, "", { extractValue: true }) as string;
          const contentType = this.getNodeParameter("contentType", i) as string;
          const destination = this.getNodeParameter("destination", i) as string;
          const options = this.getNodeParameter("options", i, {}) as IDataObject;

          let contentItem: IDataObject;
          if (contentType === "binary") {
            const binaryProp = this.getNodeParameter("binaryPropertyName", i) as string;
            const uploaded = await uploadBinaryProperty(this, i, binaryProp);
            contentItem = { type: "upload", id: uploaded.id };
          } else if (contentType === "upload") {
            const uploadId = (this.getNodeParameter("uploadId", i) as string).trim();
            contentItem = { type: "upload", id: uploadId };
          } else {
            const contentUrl = (this.getNodeParameter("contentUrl", i) as string).trim();
            contentItem = { type: contentType, url: contentUrl };
          }

          const body: IDataObject = {
            mockup: mockup.trim(),
            contents: [contentItem],
            destination,
            mode: (options.mode as string) || "sync",
            // API defaults omitted `size` to 0 (original hi-res, +1 credit); default to 1000px (1 credit).
            size: options.size !== undefined ? Number(options.size) : 1000,
          };
          if (options.format) body.format = options.format;
          if (typeof options.trim === "boolean") body.trim = options.trim;
          if (destination === "cdn" && options.cdnExpiration) {
            body.cdn = { expiration: options.cdnExpiration };
          }
          if (destination === "custom") {
            const storageId = (this.getNodeParameter("storageId", i) as string).trim();
            body.storage = {
              id: storageId,
              ...(options.storageFolder ? { folder: String(options.storageFolder).trim() } : {}),
            };
          }
          if (body.mode === "async" && options.webhook) {
            body.webhook = String(options.webhook).trim();
          }
          if (options.meta) body.meta = String(options.meta);

          if (destination === "response" && body.mode === "sync") {
            const outputProp = this.getNodeParameter("outputBinaryPropertyName", i) as string;
            const format = String(options.format || "image/png");
            const ext = format.split("/")[1] || "png";
            const rawBuffer = (await apiRequest(this, "POST", "/renders", {
              body,
              encoding: "arraybuffer",
              json: false,
            })) as Buffer;
            const binary = await this.helpers.prepareBinaryData(
              Buffer.isBuffer(rawBuffer) ? rawBuffer : Buffer.from(rawBuffer),
              `mockup-${mockup}.${ext}`,
              format,
            );
            returnData.push({
              json: { mockup, format },
              binary: { [outputProp]: binary },
              pairedItem: { item: i },
            });
          } else {
            const res = (await apiRequest(this, "POST", "/renders", { body })) as IDataObject;
            returnData.push({ json: res, pairedItem: { item: i } });
          }
        } else if (resource === "render" && operation === "get") {
          const renderId = (this.getNodeParameter("renderId", i) as string).trim();
          const res = (await apiRequest(
            this,
            "GET",
            `/renders/${encodeURIComponent(renderId)}`,
          )) as IDataObject;
          returnData.push({ json: res, pairedItem: { item: i } });
        } else if (resource === "render" && operation === "getMany") {
          const limit = this.getNodeParameter("limit", i) as number;
          const filters = this.getNodeParameter("filters", i, {}) as IDataObject;
          const qs: IDataObject = { page: 1, limit };
          if (filters.state) qs.state = filters.state;
          if (filters.meta) qs.meta = filters.meta;
          const res = (await apiRequest(this, "GET", "/renders", { qs })) as {
            renders?: IDataObject[];
          };
          for (const render of res.renders || []) {
            returnData.push({ json: render, pairedItem: { item: i } });
          }
        } else if (resource === "mockup" && operation === "search") {
          const filters = this.getNodeParameter("mockupFilters", i, {}) as IDataObject;
          const query = typeof filters.query === "string" ? filters.query.trim() : "";
          const device = typeof filters.device === "string" ? filters.device.trim() : "";
          const limit = typeof filters.limit === "number" ? filters.limit : 50;
          const qs: IDataObject = { page: 1, limit };
          if (query) qs.q = query;
          if (device) qs.device = device;
          const res = (await apiRequest(this, "GET", "/mockups", { qs })) as {
            mockups?: IDataObject[];
          };
          for (const mockup of res.mockups || []) {
            returnData.push({ json: mockup, pairedItem: { item: i } });
          }
        } else if (resource === "mockup" && operation === "get") {
          const mockupId = (this.getNodeParameter("mockupId", i) as string).trim();
          const res = (await apiRequest(
            this,
            "GET",
            `/mockups/${encodeURIComponent(mockupId)}`,
          )) as IDataObject;
          returnData.push({ json: res, pairedItem: { item: i } });
        } else if (resource === "mockup" && operation === "listDevices") {
          const res = (await apiRequest(this, "GET", "/devices")) as IDataObject[];
          for (const device of res || []) {
            returnData.push({ json: device, pairedItem: { item: i } });
          }
        } else if (resource === "upload" && operation === "uploadImage") {
          const binaryProp = this.getNodeParameter("uploadBinaryProperty", i) as string;
          const uploaded = await uploadBinaryProperty(this, i, binaryProp);
          returnData.push({ json: uploaded as unknown as IDataObject, pairedItem: { item: i } });
        } else if (resource === "account" && operation === "get") {
          const res = (await apiRequest(this, "GET", "/account")) as IDataObject;
          returnData.push({ json: res, pairedItem: { item: i } });
        } else {
          throw new NodeOperationError(
            this.getNode(),
            `Unsupported operation: ${resource}.${operation}`,
            { itemIndex: i },
          );
        }
      } catch (err) {
        if (this.continueOnFail()) {
          returnData.push({
            json: { error: err instanceof Error ? err.message : String(err) },
            pairedItem: { item: i },
          });
          continue;
        }
        throw new NodeApiError(this.getNode(), err as JsonObject, { itemIndex: i });
      }
    }

    return [returnData];
  }
}

import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  Icon,
  INodeProperties,
} from "n8n-workflow";

export class MockuuupsApi implements ICredentialType {
  name = "mockuuupsApi";
  displayName = "Mockuuups Studio API";
  icon: Icon = {
    light: "file:../nodes/Mockuuups/mockuuups.svg",
    dark: "file:../nodes/Mockuuups/mockuuups.dark.svg",
  };
  documentationUrl = "https://mockuuups.studio/api/docs/";

  properties: INodeProperties[] = [
    {
      displayName: "API Key",
      name: "apiKey",
      type: "string",
      typeOptions: { password: true },
      default: "",
      required: true,
      description: "API key from your Mockuuups Studio Developer Dashboard.",
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: "generic",
    properties: {
      headers: {
        Authorization: "=Bearer {{$credentials.apiKey}}",
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: "https://api.mockuuups.studio/v1",
      url: "/account",
      method: "GET",
    },
  };
}

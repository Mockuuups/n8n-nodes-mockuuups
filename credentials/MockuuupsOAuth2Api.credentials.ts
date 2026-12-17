import type { ICredentialTestRequest, ICredentialType, Icon, INodeProperties } from "n8n-workflow";

export class MockuuupsOAuth2Api implements ICredentialType {
  name = "mockuuupsOAuth2Api";
  extends = ["oAuth2Api"];
  displayName = "Mockuuups Studio OAuth2 API";
  icon: Icon = {
    light: "file:../nodes/Mockuuups/mockuuups.svg",
    dark: "file:../nodes/Mockuuups/mockuuups.dark.svg",
  };
  documentationUrl = "https://mockuuups.studio/api/docs/";

  properties: INodeProperties[] = [
    {
      displayName: "Grant Type",
      name: "grantType",
      type: "hidden",
      default: "authorizationCode",
    },
    {
      displayName: "Authorization URL",
      name: "authUrl",
      type: "hidden",
      default: "https://mockuuups.studio/oauth/authorize",
      required: true,
    },
    {
      displayName: "Access Token URL",
      name: "accessTokenUrl",
      type: "hidden",
      default: "https://mockuuups.studio/oauth/token",
      required: true,
    },
    {
      displayName: "Scope",
      name: "scope",
      type: "hidden",
      default: "api",
    },
    {
      displayName: "Auth URI Query Parameters",
      name: "authQueryParameters",
      type: "hidden",
      default: "",
    },
    {
      displayName: "Authentication",
      name: "authentication",
      type: "hidden",
      default: "body",
    },
  ];

  test: ICredentialTestRequest = {
    request: {
      baseURL: "https://api.mockuuups.studio/v1",
      url: "/account",
      method: "GET",
    },
  };
}

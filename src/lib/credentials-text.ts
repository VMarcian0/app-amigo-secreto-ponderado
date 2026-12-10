// Sem dependências de Node: pode ser usado no navegador.

export interface CredentialInfo {
  displayName: string;
  username: string;
  /** Token do link mágico de acesso. */
  token: string;
}

export function magicLinkUrl(token: string, siteUrl: string): string {
  return `${siteUrl.replace(/\/+$/, "")}/entrar?t=${encodeURIComponent(token)}`;
}

/** Texto pronto para copiar e mandar no WhatsApp. */
export function credentialsText(info: CredentialInfo, siteUrl: string): string {
  return [
    `🎁 Amigo Secreto - ${info.displayName}`,
    `Seu acesso: ${magicLinkUrl(info.token, siteUrl)}`,
    `Usuário: ${info.username}`,
    "O link funciona uma vez: ao abrir, crie sua senha. Depois entre com usuário e senha.",
  ].join("\n");
}

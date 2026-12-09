// Sem dependências de Node: pode ser usado no navegador.

export interface CredentialInfo {
  displayName: string;
  username: string;
  password: string;
}

/** Texto pronto para copiar e mandar no WhatsApp. */
export function credentialsText(info: CredentialInfo, siteUrl?: string): string {
  const lines = [
    `🎁 Amigo Secreto - ${info.displayName}`,
    `Usuário: ${info.username}`,
    `Senha inicial: ${info.password}`,
  ];
  if (siteUrl) lines.push(`Site: ${siteUrl}`);
  lines.push("No primeiro acesso você vai criar uma senha nova.");
  return lines.join("\n");
}

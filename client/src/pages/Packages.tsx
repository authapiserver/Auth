import { useState } from "react";
import PanelLayout from "@/components/PanelLayout";
import RequireAuth from "@/components/RequireAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Package as PackageIcon, Plus, Trash2, Copy, CheckCheck, Loader2, Link as LinkIcon, Info, Download, Power, PowerOff
} from "lucide-react";
import { cn } from "@/lib/utils";

function PackagesContent() {
  const [name, setName] = useState("");
  const [contactLink, setContactLink] = useState("");
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const utils = trpc.useUtils();
  const { data: packages, isLoading } = trpc.packages.list.useQuery();

  const createMutation = trpc.packages.create.useMutation({
    onSuccess: () => {
      toast.success("Package criado com sucesso!");
      setName("");
      setContactLink("");
      utils.packages.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.packages.delete.useMutation({
    onSuccess: () => {
      toast.success("Package excluído");
      utils.packages.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleMutation = trpc.packages.toggle.useMutation({
    onSuccess: (data) => {
      toast.success(data.isActive ? "Package ativado" : "Package desativado (Manutenção)");
      utils.packages.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const copyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
    toast.success("Token copiado!");
  };

  const downloadDocumentation = () => {
    const docContent = `# Documentação de Integração - AuthZyon (Objective-C)

Esta documentação descreve como integrar a validação de keys no seu projeto iOS usando **Objective-C**. O sistema agora suporta **Packages**, **Prefixos** e **Vínculo por Dispositivo (HWID)**.

---

## 1. Estrutura de Dados

Crie um modelo para receber a resposta da API:

\`\`\`objectivec
@interface KeyResponse : NSObject
@property (nonatomic, assign) BOOL success;
@property (nonatomic, strong) NSString *result; // "success", "invalid", "expired", etc.
@property (nonatomic, strong) NSString *key;
@property (nonatomic, strong) NSString *packageName;
@property (nonatomic, strong) NSString *expiresAt;
@property (nonatomic, strong) NSString *message;
@end
\`\`\`

---

## 2. Configurações Iniciais

Defina o seu **Token do Package** (obtido na aba Packages do painel) e a URL do seu servidor.

\`\`\`objectivec
#define API_BASE_URL @"https://seu-servidor.com/api/public"
#define PACKAGE_TOKEN @"SEU_TOKEN_AQUI" // Token gerado no painel
\`\`\`

---

## 3. Obter ID do Dispositivo (HWID)

Para garantir que a key funcione em apenas um dispositivo:

\`\`\`objectivec
- (NSString *)getDeviceID {
    return [[[UIDevice currentDevice] identifierForVendor] UUIDString];
}
\`\`\`

---

## 4. Validação de Key (Primeiro Acesso)

Use este método para validar a key inserida pelo usuário. Ele vinculará a key ao dispositivo atual e ao package.

\`\`\`objectivec
- (void)validateKey:(NSString *)key completion:(void (^)(NSDictionary *response, NSError *error))completion {
    NSURL *url = [NSURL URLWithString:[NSString stringWithFormat:@"%@/validate-key", API_BASE_URL]];
    NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:url];
    [request setHTTPMethod:@"POST"];
    [request setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
    
    NSDictionary *body = @{
        @"key": key,
        @"deviceId": [self getDeviceID],
        @"packageToken": PACKAGE_TOKEN
    };
    
    NSData *jsonData = [NSJSONSerialization dataWithJSONObject:body options:0 error:nil];
    [request setHTTPBody:jsonData];
    
    NSURLSessionDataTask *task = [[NSURLSession sharedSession] dataTaskWithRequest:request completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
        if (error) {
            completion(nil, error);
            return;
        }
        NSDictionary *json = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
        completion(json, nil);
    }];
    [task resume];
}
\`\`\`

---

## 5. Verificação Silenciosa (Auto-Login)

Ao abrir o app, use este método para verificar se a key salva ainda é válida, se não foi pausada ou banida.

\`\`\`objectivec
- (void)checkSavedKey:(NSString *)savedKey completion:(void (^)(NSDictionary *response, NSError *error))completion {
    NSURL *url = [NSURL URLWithString:[NSString stringWithFormat:@"%@/check-key", API_BASE_URL]];
    NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:url];
    [request setHTTPMethod:@"POST"];
    [request setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
    
    NSDictionary *body = @{
        @"key": savedKey,
        @"deviceId": [self getDeviceID],
        @"packageToken": PACKAGE_TOKEN
    };
    
    NSData *jsonData = [NSJSONSerialization dataWithJSONObject:body options:0 error:nil];
    [request setHTTPBody:jsonData];
    
    NSURLSessionDataTask *task = [[NSURLSession sharedSession] dataTaskWithRequest:request completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
        if (error) {
            completion(nil, error);
            return;
        }
        NSDictionary *json = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
        completion(json, nil);
    }];
    [task resume];
}
\`\`\`

---

## 6. Lógica da Tela de Login (Estilo Alerta iOS)

Para implementar a tela conforme solicitado (Título = Nome do Package, Botão Contato):

1.  **Buscar Info do Package**: Chame \`GET /package-info/SEU_TOKEN\` para obter o nome e o link de contato.
2.  **Exibir Alerta**:
    *   **Título**: Nome retornado da API.
    *   **Botão Esquerdo**: "Contato" (abre o link retornado).
    *   **Botão Direito**: "Entrar" (chama a validação).

---

## 7. Códigos de Resposta (Result)

| Código | Significado | Ação Recomendada |
| :--- | :--- | :--- |
| \`success\` / \`valid\` | Key Válida | Liberar acesso ao app |
| \`invalid\` | Key não existe | Pedir nova key |
| \`expired\` | Tempo acabou | Pedir nova key |
| \`banned\` | Key bloqueada | Bloquear acesso |
| \`paused\` | Key pausada | Exibir aviso de pausa |
| \`wrong_package\` | Key de outro app | Bloquear acesso |
| \`wrong_device\` | Key em outro celular | Bloquear acesso / Pedir Reset |
| \`package_disabled\` | Package em manutenção | Exibir mensagem de manutenção |

---

**Nota**: Certifique-se de salvar a key no \`NSUserDefaults\` após a primeira validação bem-sucedida para permitir o auto-login.
`;

    const element = document.createElement("a");
    element.setAttribute("href", "data:text/markdown;charset=utf-8," + encodeURIComponent(docContent));
    element.setAttribute("download", "DOCUMENTACAO_OBJECTIVE_C.md");
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success("Documentação baixada!");
  };

  return (
    <div className="space-y-6 max-w-4xl animate-fade-in-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Gerenciar Packages</h2>
          <p className="text-muted-foreground text-sm mt-0.5">Crie e gerencie pacotes para seus aplicativos</p>
        </div>
        <Button
          onClick={downloadDocumentation}
          className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
        >
          <Download className="w-4 h-4" />
          Baixar Documentação
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Formulário de Criação */}
        <Card className="md:col-span-1 bg-card border-border h-fit">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Plus className="w-4 h-4 text-primary" />
              Novo Package
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome do Package</Label>
              <Input
                id="name"
                placeholder="Ex: Free Fire"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-input border-border"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact">Link de Contato (Opcional)</Label>
              <Input
                id="contact"
                placeholder="https://t.me/seu_usuario"
                value={contactLink}
                onChange={(e) => setContactLink(e.target.value)}
                className="bg-input border-border"
              />
            </div>
            <Button
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
              disabled={!name || createMutation.isPending}
              onClick={() => createMutation.mutate({ name, contactLink })}
            >
              {createMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              Criar Package
            </Button>
          </CardContent>
        </Card>

        {/* Lista de Packages */}
        <Card className="md:col-span-2 bg-card border-border">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <PackageIcon className="w-4 h-4 text-primary" />
              Seus Packages ({packages?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : packages?.length === 0 ? (
              <div className="text-center py-12">
                <PackageIcon className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-20" />
                <p className="text-muted-foreground text-sm">Nenhum package criado ainda</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {packages?.map((pkg) => (
                  <div key={pkg.id} className="p-4 hover:bg-secondary/30 transition-colors group">
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-foreground">{pkg.name}</h3>
                          <div className="flex items-center gap-2 bg-secondary/50 px-2 py-1 rounded-full">
                            {pkg.isActive === 1 ? (
                              <div className="flex items-center gap-1 text-xs font-bold text-green-500">
                                <Power className="w-3 h-3" /> Ativo
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-xs font-bold text-yellow-500">
                                <PowerOff className="w-3 h-3" /> Manutenção
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-1.5 bg-secondary/50 px-2 py-1 rounded border border-border max-w-full">
                            <span className="text-[10px] uppercase font-bold text-muted-foreground">Token:</span>
                            <code className="text-xs font-mono text-primary truncate">{pkg.token}</code>
                            <button
                              onClick={() => copyToken(pkg.token)}
                              className="ml-1 text-muted-foreground hover:text-primary transition-colors"
                            >
                              {copiedToken === pkg.token ? (
                                <CheckCheck className="w-3 h-3 text-green-500" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                          {pkg.contactLink && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
                              <LinkIcon className="w-3 h-3" />
                              <a href={pkg.contactLink} target="_blank" rel="noreferrer" className="truncate max-w-[150px]">
                                Contato
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleMutation.mutate({ id: pkg.id })}
                          disabled={toggleMutation.isPending}
                          className={cn(
                            "p-2 rounded-lg transition-all",
                            pkg.isActive === 1
                              ? "bg-green-500/10 text-green-500 hover:bg-green-500/20"
                              : "bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20"
                          )}
                        >
                          {pkg.isActive === 1 ? (
                            <Power className="w-4 h-4" />
                          ) : (
                            <PowerOff className="w-4 h-4" />
                          )}
                        </button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => {
                            if (confirm("Deseja realmente excluir este package? Todas as keys vinculadas perderão a referência.")) {
                              deleteMutation.mutate({ id: pkg.id });
                            }
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="p-4 flex gap-3">
          <Info className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-primary">Dica de Integração</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Use o <strong>Token</strong> do Package no seu código Objective-C para que as keys geradas funcionem apenas no seu aplicativo. 
              O nome do package será exibido no título da tela de login do app. Você pode desativar um package para colocá-lo em manutenção!
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Packages() {
  return (
    <RequireAuth>
      <PanelLayout title="Packages">
        <PackagesContent />
      </PanelLayout>
    </RequireAuth>
  );
}

# Documentação de Integração - AuthZyon (Objective-C)

Esta documentação descreve como integrar a validação de keys no seu projeto iOS usando **Objective-C**. O sistema agora suporta **Packages**, **Prefixos** e **Vínculo por Dispositivo (HWID)**.

---

## 1. Estrutura de Dados

Crie um modelo para receber a resposta da API:

```objectivec
@interface KeyResponse : NSObject
@property (nonatomic, assign) BOOL success;
@property (nonatomic, strong) NSString *result; // "success", "invalid", "expired", etc.
@property (nonatomic, strong) NSString *key;
@property (nonatomic, strong) NSString *packageName;
@property (nonatomic, strong) NSString *expiresAt;
@property (nonatomic, strong) NSString *message;
@end
```

---

## 2. Configurações Iniciais

Defina o seu **Token do Package** (obtido na aba Packages do painel) e a URL do seu servidor.

```objectivec
#define API_BASE_URL @"https://seu-servidor.com/api/public"
#define PACKAGE_TOKEN @"SEU_TOKEN_AQUI" // Token gerado no painel
```

---

## 3. Obter ID do Dispositivo (HWID)

Para garantir que a key funcione em apenas um dispositivo:

```objectivec
- (NSString *)getDeviceID {
    return [[[UIDevice currentDevice] identifierForVendor] UUIDString];
}
```

---

## 4. Validação de Key (Primeiro Acesso)

Use este método para validar a key inserida pelo usuário. Ele vinculará a key ao dispositivo atual e ao package.

```objectivec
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
```

---

## 5. Verificação Silenciosa (Auto-Login)

Ao abrir o app, use este método para verificar se a key salva ainda é válida, se não foi pausada ou banida.

```objectivec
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
```

---

## 6. Lógica da Tela de Login (Estilo Alerta iOS)

Para implementar a tela conforme solicitado (Título = Nome do Package, Botão Contato):

1.  **Buscar Info do Package**: Chame `GET /package-info/SEU_TOKEN` para obter o nome e o link de contato.
2.  **Exibir Alerta**:
    *   **Título**: Nome retornado da API.
    *   **Botão Esquerdo**: "Contato" (abre o link retornado).
    *   **Botão Direito**: "Entrar" (chama a validação).

---

## 7. Códigos de Resposta (Result)

| Código | Significado | Ação Recomendada |
| :--- | :--- | :--- |
| `success` / `valid` | Key Válida | Liberar acesso ao app |
| `invalid` | Key não existe | Pedir nova key |
| `expired` | Tempo acabou | Pedir nova key |
| `banned` | Key bloqueada | Bloquear acesso |
| `paused` | Key pausada | Exibir aviso de pausa |
| `wrong_package` | Key de outro app | Bloquear acesso |
| `wrong_device` | Key em outro celular | Bloquear acesso / Pedir Reset |

---

**Nota**: Certifique-se de salvar a key no `NSUserDefaults` após a primeira validação bem-sucedida para permitir o auto-login.

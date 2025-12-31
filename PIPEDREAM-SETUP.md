# 🚀 Automação Pipedream - Rastreamento Correios

Guia completo para configurar a automação de rastreamento dos Correios usando Linketrack no Pipedream.

## 📋 Pré-requisitos

1. Conta no [Pipedream](https://pipedream.com) (gratuita)
2. Credenciais da API Linketrack:
   - Usuário (user)
   - Token de autenticação

## 🔧 Configuração Passo a Passo

### 1. Criar Novo Workflow no Pipedream

1. Acesse [pipedream.com](https://pipedream.com)
2. Clique em "New Workflow"
3. Dê um nome: "Rastreamento Correios"

### 2. Configurar Trigger (HTTP / Webhook)

1. Clique em "Select a trigger"
2. Escolha **"HTTP / Webhook"**
3. Selecione **"New Requests"**
4. Copie a URL do webhook gerada (algo como: `https://xxx.m.pipedream.net`)

### 3. Adicionar Steps

#### Step 1: Extrair Código de Rastreio

```javascript
export default defineComponent({
  async run({ steps, $ }) {
    const codigoRastreio = steps.trigger.event.query?.codigo ||
                          steps.trigger.event.body?.codigo;

    if (!codigoRastreio) {
      throw new Error("Código de rastreio não fornecido");
    }

    $.export("codigo_rastreio", codigoRastreio);
    return { codigo_rastreio: codigoRastreio };
  },
});
```

#### Step 2: Consultar API Linketrack

```javascript
export default defineComponent({
  async run({ steps, $ }) {
    const axios = require('axios');

    const USER = 'SEU_USUARIO_AQUI';  // ⚠️ SUBSTITUA
    const TOKEN = 'SEU_TOKEN_AQUI';    // ⚠️ SUBSTITUA
    const codigo = steps.step_1.codigo_rastreio;

    const response = await axios({
      method: 'GET',
      url: 'https://api.linketrack.com/track/json',
      params: { user: USER, token: TOKEN, codigo: codigo }
    });

    $.export("tracking_data", response.data);
    return response.data;
  },
});
```

#### Step 3: Formatar Resposta

```javascript
export default defineComponent({
  async run({ steps, $ }) {
    const data = steps.step_2;
    const eventos = data.eventos || [];
    const statusAtual = eventos[0];

    let mensagem = `📦 Rastreamento: ${data.codigo}\n\n`;

    if (statusAtual) {
      mensagem += `📍 Status: ${statusAtual.status}\n`;
      mensagem += `📅 Data: ${statusAtual.data} ${statusAtual.hora || ''}\n`;
      mensagem += `📍 Local: ${statusAtual.local || 'N/A'}\n`;
    }

    return { mensagem, eventos, entregue: statusAtual?.status?.toLowerCase().includes('entregue') };
  },
});
```

## 🎯 Como Usar

### Método 1: Via Query Parameter (GET)

```bash
curl "https://SEU_WEBHOOK_URL?codigo=AA123456789BR"
```

### Método 2: Via Body (POST)

```bash
curl -X POST https://SEU_WEBHOOK_URL \
  -H "Content-Type: application/json" \
  -d '{"codigo": "AA123456789BR"}'
```

### Método 3: Via Browser

```
https://SEU_WEBHOOK_URL?codigo=AA123456789BR
```

## 📱 Exemplos de Integração

### Integrar com Telegram

Adicione um step "Send Message" usando a integração do Telegram:

```javascript
export default defineComponent({
  props: {
    telegram: {
      type: "app",
      app: "telegram_bot_api",
    }
  },
  async run({ steps, $ }) {
    await this.telegram.sendMessage({
      chat_id: "SEU_CHAT_ID",
      text: steps.step_3.mensagem
    });
  },
});
```

### Integrar com Email

Use a ação "Send Email" do Pipedream:

```javascript
export default defineComponent({
  async run({ steps, $ }) {
    await $.send.email({
      subject: `Rastreamento: ${steps.step_1.codigo_rastreio}`,
      text: steps.step_3.mensagem,
    });
  },
});
```

### Integrar com Google Sheets

Adicione os dados em uma planilha:

```javascript
export default defineComponent({
  props: {
    googleSheets: {
      type: "app",
      app: "google_sheets",
    }
  },
  async run({ steps, $ }) {
    await this.googleSheets.appendRow({
      spreadsheetId: "SEU_SPREADSHEET_ID",
      range: "Sheet1!A:E",
      values: [[
        new Date().toISOString(),
        steps.step_1.codigo_rastreio,
        steps.step_3.eventos[0]?.status,
        steps.step_3.eventos[0]?.local,
        steps.step_3.entregue ? "Sim" : "Não"
      ]]
    });
  },
});
```

## 🔐 Gerenciar Credenciais com Segurança

Em vez de colocar USER e TOKEN direto no código:

1. Vá em "Settings" do workflow
2. Clique em "Environment Variables"
3. Adicione:
   - `LINKETRACK_USER` = seu usuário
   - `LINKETRACK_TOKEN` = seu token

4. Use no código:

```javascript
const USER = process.env.LINKETRACK_USER;
const TOKEN = process.env.LINKETRACK_TOKEN;
```

## 📊 Exemplo de Resposta da API

```json
{
  "codigo": "AA123456789BR",
  "servico": "SEDEX",
  "quantidade": 3,
  "eventos": [
    {
      "data": "30/12/2025",
      "hora": "14:30",
      "local": "São Paulo - SP",
      "status": "Objeto entregue ao destinatário",
      "subStatus": ["Entrega realizada"]
    },
    {
      "data": "30/12/2025",
      "hora": "08:15",
      "local": "São Paulo - SP",
      "status": "Objeto saiu para entrega",
      "subStatus": []
    },
    {
      "data": "29/12/2025",
      "hora": "20:00",
      "local": "Rio de Janeiro - RJ",
      "status": "Objeto postado",
      "subStatus": []
    }
  ]
}
```

## 🎨 Personalizações Avançadas

### Filtrar apenas encomendas entregues

```javascript
if (!steps.step_3.entregue) {
  return $.flow.exit("Encomenda ainda não foi entregue");
}
// Continua apenas se entregue
```

### Agendar verificação periódica

1. Troque o trigger HTTP por **"Schedule"**
2. Configure para verificar a cada X horas
3. Mantenha os códigos em uma lista/planilha

### Webhook para múltiplos códigos

```javascript
const codigos = steps.trigger.event.body.codigos; // array de códigos

for (const codigo of codigos) {
  // processar cada código
}
```

## 🆘 Troubleshooting

### Erro: "Código não fornecido"
- Verifique se está passando o parâmetro `codigo` na URL ou body

### Erro 401/403 da API
- Verifique suas credenciais USER e TOKEN
- Crie uma conta gratuita em https://linketrack.com

### Timeout
- Aumente o timeout no axios para 30000ms (30 segundos)

### Código inválido
- Formato correto: 2 letras + 9 números + 2 letras (ex: AA123456789BR)

## 📚 Recursos Adicionais

- [Documentação Pipedream](https://pipedream.com/docs)
- [API Linketrack](https://linketrack.com)
- [Códigos de rastreio Correios](https://www.correios.com.br/enviar/precisa-de-ajuda/rastreamento-de-objetos)

## 💡 Ideias de Uso

1. **E-commerce**: Enviar atualizações automáticas aos clientes
2. **Logística**: Monitorar entregas em tempo real
3. **Pessoal**: Acompanhar suas próprias encomendas
4. **Dashboards**: Criar visualizações de status de entregas
5. **Alertas**: Notificações quando o status mudar

---

**Dica**: Use o modo "Test" do Pipedream para testar cada step antes de ativar o workflow!

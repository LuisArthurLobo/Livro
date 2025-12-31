// Pipedream Workflow - Rastreamento Correios via Linketrack
// Este workflow pode ser usado no Pipedream para rastrear encomendas dos Correios

// ============================================
// TRIGGER: HTTP / Webhook
// ============================================
// Configure um trigger HTTP no Pipedream para receber requisições
// Endpoint: será gerado automaticamente pelo Pipedream
// Método: POST ou GET

// ============================================
// STEP 1: Extrair código de rastreio
// ============================================
export default defineComponent({
  name: "Rastreamento Correios - Linketrack",
  version: "0.0.1",
  async run({ steps, $ }) {
    // Extrai o código de rastreio do evento
    // Pode vir via query parameter (?codigo=AA123456789BR) ou no body
    const codigoRastreio = steps.trigger.event.query?.codigo ||
                          steps.trigger.event.body?.codigo ||
                          steps.trigger.event.codigo;

    if (!codigoRastreio) {
      $.export("error", "Código de rastreio não fornecido");
      throw new Error("Por favor, forneça um código de rastreio");
    }

    // Valida formato básico do código (formato comum dos Correios: AA123456789BR)
    const formatoValido = /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(codigoRastreio);

    $.export("codigo_rastreio", codigoRastreio);
    $.export("formato_valido", formatoValido);

    return {
      codigo_rastreio: codigoRastreio,
      formato_valido: formatoValido
    };
  },
});

// ============================================
// STEP 2: Consultar API Linketrack
// ============================================
export default defineComponent({
  name: "Consultar API Linketrack",
  version: "0.0.1",
  async run({ steps, $ }) {
    const axios = require('axios');

    // Configurações da API
    // IMPORTANTE: Substitua com suas credenciais da Linketrack
    const USER = 'teste'; // Substitua pelo seu usuário
    const TOKEN = '1abcd00b2731640e886fb41a8a9671ad1434c599dbaa0a0de9a5aa619f29a83f'; // Substitua pelo seu token
    const codigo = steps.step_1.codigo_rastreio;

    try {
      // Faz a requisição para a API
      const response = await axios({
        method: 'GET',
        url: 'https://api.linketrack.com/track/json',
        params: {
          user: USER,
          token: TOKEN,
          codigo: codigo
        },
        timeout: 10000 // 10 segundos de timeout
      });

      const data = response.data;

      // Extrai informações principais
      const statusAtual = data.eventos && data.eventos.length > 0
        ? data.eventos[0]
        : null;

      $.export("tracking_data", data);
      $.export("status_atual", statusAtual);
      $.export("quantidade_eventos", data.eventos?.length || 0);

      return {
        sucesso: true,
        codigo: codigo,
        quantidade_eventos: data.eventos?.length || 0,
        status_atual: statusAtual,
        historico_completo: data.eventos || [],
        dados_completos: data
      };

    } catch (error) {
      $.export("erro", error.message);

      if (error.response) {
        // Erro da API
        return {
          sucesso: false,
          codigo: codigo,
          erro: "Erro ao consultar API",
          detalhes: error.response.data,
          status_code: error.response.status
        };
      } else {
        // Erro de rede ou timeout
        return {
          sucesso: false,
          codigo: codigo,
          erro: error.message
        };
      }
    }
  },
});

// ============================================
// STEP 3: Formatar Resposta
// ============================================
export default defineComponent({
  name: "Formatar Resposta",
  version: "0.0.1",
  async run({ steps, $ }) {
    const resultado = steps.step_2;

    if (!resultado.sucesso) {
      return {
        mensagem: "❌ Erro ao rastrear encomenda",
        codigo: resultado.codigo,
        erro: resultado.erro
      };
    }

    const statusAtual = resultado.status_atual;
    const eventos = resultado.historico_completo;

    // Formata a mensagem de resposta
    let mensagem = `📦 Rastreamento: ${resultado.codigo}\n\n`;

    if (statusAtual) {
      mensagem += `📍 Status Atual:\n`;
      mensagem += `   Data: ${statusAtual.data} ${statusAtual.hora || ''}\n`;
      mensagem += `   Status: ${statusAtual.status}\n`;
      mensagem += `   Local: ${statusAtual.local || 'N/A'}\n`;
      if (statusAtual.subStatus) {
        mensagem += `   Detalhes: ${statusAtual.subStatus.join(' - ')}\n`;
      }
      mensagem += `\n`;
    }

    // Adiciona histórico
    if (eventos && eventos.length > 0) {
      mensagem += `📋 Histórico (${eventos.length} eventos):\n\n`;

      eventos.forEach((evento, index) => {
        mensagem += `${index + 1}. ${evento.data} ${evento.hora || ''}\n`;
        mensagem += `   ${evento.status}\n`;
        if (evento.local) {
          mensagem += `   Local: ${evento.local}\n`;
        }
        if (evento.subStatus && evento.subStatus.length > 0) {
          mensagem += `   ${evento.subStatus.join(' - ')}\n`;
        }
        mensagem += `\n`;
      });
    }

    $.export("mensagem_formatada", mensagem);

    return {
      codigo: resultado.codigo,
      mensagem: mensagem,
      status_atual: statusAtual,
      total_eventos: eventos?.length || 0,
      entregue: statusAtual?.status?.toLowerCase().includes('entregue') || false,
      dados_brutos: resultado.dados_completos
    };
  },
});

// ============================================
// STEP 4 (OPCIONAL): Enviar Notificação
// ============================================
// Você pode adicionar steps adicionais para:
// - Enviar email com o status
// - Enviar mensagem no WhatsApp/Telegram
// - Salvar em banco de dados
// - Enviar webhook para outro sistema
// etc.

require("dotenv").config();

const express = require("express");
const path = require("path");
const crypto = require("crypto");

const app = express();

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));


// =========================
// PRODUTOS
// =========================

const CATALOG = {

  spotify: {
    title: "Spotify Premium - 30 dias",
    unit_price: 12.90
  },

  youtube: {
    title: "YouTube Premium - 30 dias",
    unit_price: 9.90
  },

  netflix: {
    title: "Netflix - 30 dias",
    unit_price: 9.90
  },

  gamepass: {
    title: "Game Pass Ultimate - 30 dias",
    unit_price: 14.90
  },

  prime: {
    title: "Prime Video - 30 dias",
    unit_price: 9.90
  },

  crunchyroll: {
    title: "Crunchyroll Premium - 30 dias",
    unit_price: 8.90
  }

};


// =========================
// CHECKOUT MERCADO PAGO
// =========================

app.post("/api/checkout", async (req, res) => {

  try {

    if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {

      return res.status(503).json({
        error: "Mercado Pago ainda não configurado."
      });

    }

    const rawItems =
      Array.isArray(req.body.items)
        ? req.body.items
        : [];


    if (!rawItems.length || rawItems.length > 20) {

      return res.status(400).json({
        error: "Carrinho inválido."
      });

    }


    // Os preços são definidos pelo servidor
    const items = rawItems.map(i => {

      const product = CATALOG[i.id];

      const qty = Math.max(
        1,
        Math.min(10, Number(i.qty) || 1)
      );


      if (!product) {
        throw new Error("Produto inválido.");
      }


      return {

        id: i.id,

        title: product.title,

        quantity: qty,

        currency_id: "BRL",

        unit_price: product.unit_price

      };

    });


    const base =
      (
        process.env.BASE_URL ||
        `${req.protocol}://${req.get("host")}`
      ).replace(/\/$/, "");


    const external_reference =
      "SH-" +
      Date.now() +
      "-" +
      crypto.randomBytes(3).toString("hex");


    const payload = {

      items,

      external_reference,

      statement_descriptor: "STREAMHUB",

      back_urls: {

        success:
          `${base}/status.html?result=success`,

        pending:
          `${base}/status.html?result=pending`,

        failure:
          `${base}/status.html?result=failure`

      },

      auto_return: "approved"

    };


    const mp = await fetch(
      "https://api.mercadopago.com/checkout/preferences",
      {

        method: "POST",

        headers: {

          Authorization:
            `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`,

          "Content-Type": "application/json"

        },

        body: JSON.stringify(payload)

      }
    );


    const data = await mp.json();


    if (!mp.ok) {

      console.error(
        "Erro Mercado Pago:",
        data
      );

      return res.status(502).json({
        error: "Erro ao criar checkout."
      });

    }


    res.json({

      checkout_url: data.init_point,

      preference_id: data.id

    });


  } catch (error) {

    console.error(error);

    res.status(400).json({
      error:
        error.message ||
        "Erro no pedido."
    });

  }

});


// =========================
// WEBHOOK MERCADO PAGO
// =========================

app.post("/api/webhook", async (req, res) => {
  try {
    const xSignature = req.headers["x-signature"];
    const xRequestId = req.headers["x-request-id"];
    const dataId =
      req.query?.["data.id"] ||
      req.body?.data?.id;

    const secret =
      process.env.MERCADOPAGO_WEBHOOK_SECRET;

    if (
      !xSignature ||
      !xRequestId ||
      !dataId ||
      !secret
    ) {
      console.log("Webhook sem dados de assinatura.");
      return res.sendStatus(401);
    }

    const parts = {};

    xSignature.split(",").forEach(part => {
      const [key, value] = part.split("=");

      if (key && value) {
        parts[key.trim()] = value.trim();
      }
    });

    const ts = parts.ts;
    const receivedHash = parts.v1;

    if (!ts || !receivedHash) {
      console.log("x-signature inválido.");
      return res.sendStatus(401);
    }

    const manifest =
      `id:${dataId};` +
      `request-id:${xRequestId};` +
      `ts:${ts};`;

    const expectedHash =
      crypto
        .createHmac("sha256", secret)
        .update(manifest)
        .digest("hex");

    const receivedBuffer =
      Buffer.from(receivedHash, "hex");

    const expectedBuffer =
      Buffer.from(expectedHash, "hex");

    const validSignature =
      receivedBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(
        receivedBuffer,
        expectedBuffer
      );

    if (!validSignature) {
      console.log("❌ ASSINATURA DO WEBHOOK INVÁLIDA");
      return res.sendStatus(401);
    }

    console.log("✅ WEBHOOK AUTÊNTICO");

    // Confirma recebimento
    res.sendStatus(200);

    const eventType =
      req.body?.type ||
      req.query?.type;

    console.log(
      "========== WEBHOOK MERCADO PAGO =========="
    );

    console.log("Tipo:", eventType);
    console.log("Data ID:", dataId);

    if (
      eventType &&
      eventType !== "payment"
    ) {
      console.log(
        "Evento ignorado: não é payment."
      );
      return;
    }

    if (
      !process.env.MERCADOPAGO_ACCESS_TOKEN
    ) {
      console.error(
        "Access Token não configurado."
      );
      return;
    }

    const response = await fetch(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`,
      {
        headers: {
          Authorization:
            `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`
        }
      }
    );

    if (response.status === 404) {
      console.log(
        `Pagamento ${dataId} não encontrado.`
      );

      console.log(
        "Se foi pelo simulador, o ID pode ser fictício."
      );

      return;
    }

    if (!response.ok) {
      const errorText =
        await response.text();

      console.error(
        "Erro ao consultar pagamento:",
        response.status,
        errorText
      );

      return;
    }

    const payment =
      await response.json();

    console.log(
      "Pagamento:",
      payment.id
    );

    console.log(
      "Status:",
      payment.status
    );

    console.log(
      "Valor:",
      payment.transaction_amount
    );

    console.log(
      "Referência:",
      payment.external_reference
    );

    if (payment.status === "approved") {
      console.log(
        "✅ PAGAMENTO APROVADO"
      );

      console.log(
        "Pedido:",
        payment.external_reference
      );
    }

  } catch (error) {
    console.error(
      "Erro no webhook:",
      error
    );

    if (!res.headersSent) {
      res.sendStatus(500);
    }
  }
});


// =========================
// SERVIDOR
// =========================

const PORT =
  process.env.PORT || 3000;


app.listen(
  PORT,
  () => {

    console.log(
      `UpStreamBR rodando na porta ${PORT}`
    );

  }
);

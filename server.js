require("dotenv").config();
const express = require("express");
const path = require("path");
const crypto = require("crypto");
const app = express();

app.use(express.json({limit:"20kb"}));
app.use(express.static(path.join(__dirname,"public")));

const CATALOG = {
  spotify:{title:"Spotify Premium - 30 dias",unit_price:12.90},
  youtube:{title:"YouTube Premium - 30 dias",unit_price:9.90},
  netflix:{title:"Netflix - 30 dias",unit_price:9.90},
  gamepass:{title:"Game Pass Ultimate - 30 dias",unit_price:14.90},
  prime:{title:"Prime Video - 30 dias",unit_price:9.90},
  crunchyroll:{title:"Crunchyroll Premium - 30 dias",unit_price:8.90}
};

app.post("/api/checkout", async (req,res)=>{
  try{
    if(!process.env.MERCADOPAGO_ACCESS_TOKEN){
      return res.status(503).json({error:"O Mercado Pago ainda não foi configurado no servidor."});
    }
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    if(!rawItems.length || rawItems.length > 20) return res.status(400).json({error:"Carrinho inválido."});

    // IMPORTANTE: título e preço vêm sempre do servidor, nunca do navegador.
    const items = rawItems.map(i=>{
      const product = CATALOG[i.id];
      const qty = Math.max(1,Math.min(10,Number(i.qty)||1));
      if(!product) throw new Error("Produto inválido.");
      return {
        id:i.id,
        title:product.title,
        quantity:qty,
        currency_id:"BRL",
        unit_price:product.unit_price
      };
    });

    const base = (process.env.BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/,"");
    const external_reference = "SH-"+Date.now()+"-"+crypto.randomBytes(3).toString("hex");

    const payload = {
      items,
      external_reference,
      statement_descriptor:"STREAMHUB",
      back_urls:{
        success:`${base}/status.html?result=success`,
        pending:`${base}/status.html?result=pending`,
        failure:`${base}/status.html?result=failure`
      },
      auto_return:"approved"
    };

    const mp = await fetch("https://api.mercadopago.com/checkout/preferences",{
      method:"POST",
      headers:{
        "Authorization":`Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`,
        "Content-Type":"application/json"
      },
      body:JSON.stringify(payload)
    });

    const data = await mp.json();
    if(!mp.ok){
      console.error("Mercado Pago:", data);
      return res.status(502).json({error:"Erro ao criar checkout no Mercado Pago."});
    }

    res.json({checkout_url:data.init_point, preference_id:data.id});
  }catch(err){
    console.error(err);
    res.status(400).json({error:err.message || "Erro no pedido."});
  }
});

app.post("/api/webhook", async (req, res) => {
  try {
    // Responde rápido ao Mercado Pago
    res.sendStatus(200);

    const paymentId =
      req.body?.data?.id ||
      req.query?.["data.id"] ||
      req.query?.id;

    if (!paymentId) {
      console.log("Webhook recebido sem paymentId:", req.body);
      return;
    }

    const response = await fetch(
      `https://api.mercadopago.com/v1/payments/${paymentId}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`
        }
      }
    );

    const payment = await response.json();

    console.log("WEBHOOK MERCADO PAGO");
    console.log("Pagamento:", payment.id);
    console.log("Status:", payment.status);
    console.log("Valor:", payment.transaction_amount);
    console.log("Referência:", payment.external_reference);

    if (payment.status === "approved") {
      console.log("✅ PAGAMENTO APROVADO");
      // Depois vamos colocar aqui a criação do pedido/entrega
    }
  } catch (error) {
    console.error("Erro no webhook:", error);
  }
}); 

const PORT=process.env.PORT || 3000;
app.listen(PORT,()=>console.log(`StreamHub em http://localhost:${PORT}`));

const galeriaEl = document.getElementById("galeria");
const modalEl = document.getElementById("modal-pagamento");
const fecharModalBtn = document.getElementById("fechar-modal");
const modalTituloEl = document.getElementById("modal-titulo");
const modalPrecoEl = document.getElementById("modal-preco");
const emailInputEl = document.getElementById("email-comprador");
const btnGerarPix = document.getElementById("btn-gerar-pix");

const areaPixEl = document.getElementById("area-pix");
const qrImagemEl = document.getElementById("qr-imagem");
const codigoPixEl = document.getElementById("codigo-pix");
const btnCopiarEl = document.getElementById("btn-copiar");
const statusPagamentoEl = document.getElementById("status-pagamento");

let fotoSelecionada = null;
let intervaloVerificacao = null;

function formatarPreco(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function limparVerificacao() {
    if (intervaloVerificacao) {
        clearInterval(intervaloVerificacao);
        intervaloVerificacao = null;
    }
}

function abrirModal(foto) {
    fotoSelecionada = foto;
    limparVerificacao();

    modalTituloEl.textContent = foto.titulo;
    modalPrecoEl.textContent = formatarPreco(foto.preco);

    areaPixEl.classList.add("hidden");
    qrImagemEl.classList.add("hidden");
    qrImagemEl.removeAttribute("src");
    codigoPixEl.value = "";
    statusPagamentoEl.textContent = "Aguardando pagamento...";
    btnGerarPix.disabled = false;

    modalEl.classList.remove("hidden");
}

function fecharModal() {
    limparVerificacao();
    modalEl.classList.add("hidden");
    fotoSelecionada = null;
}

fecharModalBtn.addEventListener("click", fecharModal);

modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) {
        fecharModal();
    }
});

async function carregarGaleria() {
    try {
        const resposta = await fetch("/api/fotos");
        const fotos = await resposta.json();

        galeriaEl.innerHTML = "";

        fotos.forEach((foto) => {
            const card = document.createElement("div");
            card.className = "card-foto";

            const img = document.createElement("img");
            img.src = foto.previa;
            img.alt = foto.titulo;

            const titulo = document.createElement("h3");
            titulo.textContent = foto.titulo;

            const preco = document.createElement("p");
            preco.className = "preco";
            preco.textContent = formatarPreco(foto.preco);

            const botao = document.createElement("button");
            botao.className = "btn-desbloquear";
            botao.type = "button";
            botao.textContent = "Desbloquear";
            botao.addEventListener("click", () => abrirModal(foto));

            card.append(img, titulo, preco, botao);
            galeriaEl.appendChild(card);
        });
    } catch (erro) {
        console.error("Erro ao carregar galeria:", erro);
        galeriaEl.innerHTML = "<p>Não foi possível carregar as fotos.</p>";
    }
}

btnGerarPix.addEventListener("click", async () => {
    if (!fotoSelecionada) return;

    const email = emailInputEl.value.trim() || "comprador@exemplo.com";
    btnGerarPix.disabled = true;
    statusPagamentoEl.textContent = "Gerando PIX...";

    try {
        const resposta = await fetch("/api/criar-pix", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                fotoId: fotoSelecionada.id,
                email
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.erro || "Erro ao gerar PIX.");
        }

        areaPixEl.classList.remove("hidden");

        if (dados.qrCodeBase64) {
            qrImagemEl.src = `data:image/png;base64,${dados.qrCodeBase64}`;
            qrImagemEl.classList.remove("hidden");
        }

        codigoPixEl.value = dados.pixCopiaCola || "";
        statusPagamentoEl.textContent = "Aguardando confirmação do pagamento...";

        iniciarVerificacaoPagamento(dados.paymentId, fotoSelecionada.id);
    } catch (erro) {
        console.error("Erro ao criar PIX:", erro);
        statusPagamentoEl.textContent = erro.message || "Falha ao gerar o PIX.";
        btnGerarPix.disabled = false;
    }
});

function iniciarVerificacaoPagamento(paymentId, fotoId) {
    limparVerificacao();

    intervaloVerificacao = setInterval(async () => {
        try {
            const resposta = await fetch(`/api/verificar-pagamento/${paymentId}`);
            const dados = await resposta.json();

            if (resposta.ok && dados.aprovado && dados.original) {
                limparVerificacao();
                statusPagamentoEl.textContent = "Pagamento aprovado! Imagem liberada.";

                const containerLiberado = document.createElement("div");
                containerLiberado.className = "foto-liberada";

                const imgOriginal = document.createElement("img");
                imgOriginal.src = dados.original;
                imgOriginal.alt = fotoSelecionada ? fotoSelecionada.titulo : "Foto liberada";
                imgOriginal.style.maxWidth = "100%";
                imgOriginal.style.marginTop = "12px";

                const linkDownload = document.createElement("a");
                linkDownload.href = dados.original;
                linkDownload.target = "_blank";
                linkDownload.rel = "noopener noreferrer";
                linkDownload.textContent = "Abrir imagem em alta resolução";
                linkDownload.style.display = "inline-block";
                linkDownload.style.marginTop = "8px";

                containerLiberado.append(imgOriginal, linkDownload);

                const jaExiste = areaPixEl.querySelector(".foto-liberada");
                if (jaExiste) jaExiste.remove();
                areaPixEl.appendChild(containerLiberado);
            }
        } catch (erro) {
            console.error("Erro ao verificar pagamento:", erro);
        }
    }, 4000);
}

btnCopiarEl.addEventListener("click", async () => {
    if (!codigoPixEl.value) return;

    try {
        await navigator.clipboard.writeText(codigoPixEl.value);
        btnCopiarEl.textContent = "Copiado!";
        setTimeout(() => {
            btnCopiarEl.textContent = "Copiar";
        }, 2000);
    } catch {
        codigoPixEl.select();
        document.execCommand("copy");
        btnCopiarEl.textContent = "Copiado!";
        setTimeout(() => {
            btnCopiarEl.textContent = "Copiar";
        }, 2000);
    }
});

carregarGaleria();
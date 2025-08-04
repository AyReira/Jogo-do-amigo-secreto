/**
 * Aplicação Amigo Secreto
 * Gerencia sorteios de amigo secreto com interface web
 * @version 1.0.0
 */

'use strict';

// Módulo principal da aplicação (IIFE para evitar poluição do escopo global)
const AmigoSecretoApp = (() => {
    // Estado da aplicação
    const state = {
        participants: [],
        isDrawn: false
    };

    // Configurações
    const config = {
        maxNameLength: 50,
        minParticipants: 2,
        maxRetries: 10,
        animationDelay: 10
    };

    // Seletores DOM (cache dos elementos)
    const elements = {
        form: null,
        input: null,
        participantsList: null,
        resultContainer: null,
        buttons: {
            add: null,
            singleDraw: null,
            completeDraw: null,
            clear: null
        }
    };

    // Mensagens da aplicação
    const messages = {
        emptyName: 'Por favor, digite um nome!',
        duplicateName: 'Este nome já foi adicionado!',
        minParticipants: 'É necessário pelo menos 2 participantes!',
        confirmClear: 'Tem certeza que deseja limpar toda a lista?',
        drawError: 'Erro no sorteio. Tente novamente!',
        singleDrawTitle: '🎉 Amigo sorteado:',
        completeDrawTitle: '🎁 Resultado do Amigo Secreto:'
    };

    /**
     * Inicializa a aplicação
     */
    const init = () => {
        try {
            cacheElements();
            bindEvents();
            updateButtonStates();
            console.log('Aplicação Amigo Secreto inicializada com sucesso');
        } catch (error) {
            console.error('Erro ao inicializar aplicação:', error);
            showError('Erro ao carregar a aplicação. Recarregue a página.');
        }
    };

    /**
     * Armazena referências dos elementos DOM
     */
    const cacheElements = () => {
        elements.form = document.querySelector('.input-form');
        elements.input = document.getElementById('amigo');
        elements.participantsList = document.getElementById('listaAmigos');
        elements.resultContainer = document.getElementById('resultado');
        
        // Cache dos botões usando data attributes
        elements.buttons.add = document.querySelector('[data-action="add"]') || elements.form?.querySelector('button[type="submit"]');
        elements.buttons.singleDraw = document.querySelector('[data-action="single-draw"]');
        elements.buttons.completeDraw = document.querySelector('[data-action="complete-draw"]');
        elements.buttons.clear = document.querySelector('[data-action="clear-list"]');

        // Validação dos elementos obrigatórios
        const requiredElements = [elements.input, elements.participantsList, elements.resultContainer];
        if (requiredElements.some(el => !el)) {
            throw new Error('Elementos DOM obrigatórios não encontrados');
        }
    };

    /**
     * Vincula eventos aos elementos
     */
    const bindEvents = () => {
        // Evento do formulário
        elements.form?.addEventListener('submit', handleAddParticipant);
        
        // Eventos dos botões
        elements.buttons.singleDraw?.addEventListener('click', handleSingleDraw);
        elements.buttons.completeDraw?.addEventListener('click', handleCompleteDraw);
        elements.buttons.clear?.addEventListener('click', handleClearList);
        
        // Evento de input para validação em tempo real
        elements.input?.addEventListener('input', handleInputChange);
        
        // Evento de tecla Enter no input
        elements.input?.addEventListener('keypress', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                handleAddParticipant(event);
            }
        });
    };

    /**
     * Manipula a adição de participante
     * @param {Event} event - Evento do formulário
     */
    const handleAddParticipant = (event) => {
        event.preventDefault();
        
        const name = sanitizeName(elements.input.value);
        const validation = validateParticipantName(name);
        
        if (!validation.isValid) {
            showError(validation.message);
            elements.input.focus();
            return;
        }

        try {
            addParticipant(name);
            elements.input.value = '';
            elements.input.focus();
            updateUI();
            
            // Feedback visual
            showSuccess(`${name} adicionado com sucesso!`);
        } catch (error) {
            console.error('Erro ao adicionar participante:', error);
            showError('Erro ao adicionar participante');
        }
    };

    /**
     * Sanitiza o nome do participante
     * @param {string} name - Nome a ser sanitizado
     * @returns {string} Nome sanitizado
     */
    const sanitizeName = (name) => {
        return name.trim().replace(/\s+/g, ' ');
    };

    /**
     * Valida o nome do participante
     * @param {string} name - Nome a validar
     * @returns {Object} Resultado da validação
     */
    const validateParticipantName = (name) => {
        if (!name) {
            return { isValid: false, message: messages.emptyName };
        }
        
        if (name.length > config.maxNameLength) {
            return { isValid: false, message: `Nome muito longo (máximo ${config.maxNameLength} caracteres)` };
        }
        
        if (state.participants.some(participant => participant.toLowerCase() === name.toLowerCase())) {
            return { isValid: false, message: messages.duplicateName };
        }
        
        return { isValid: true };
    };

    /**
     * Adiciona participante ao estado
     * @param {string} name - Nome do participante
     */
    const addParticipant = (name) => {
        state.participants.push(name);
        state.isDrawn = false;
    };

    /**
     * Remove participante do estado
     * @param {number} index - Índice do participante
     */
    const removeParticipant = (index) => {
        if (index >= 0 && index < state.participants.length) {
            const removedName = state.participants[index];
            state.participants.splice(index, 1);
            state.isDrawn = false;
            updateUI();
            showSuccess(`${removedName} removido da lista`);
        }
    };

    /**
     * Manipula o sorteio simples
     */
    const handleSingleDraw = () => {
        if (state.participants.length < 1) {
            showError('Adicione pelo menos um participante!');
            return;
        }

        try {
            const winner = getRandomParticipant();
            displaySingleResult(winner);
            state.isDrawn = true;
        } catch (error) {
            console.error('Erro no sorteio simples:', error);
            showError(messages.drawError);
        }
    };

    /**
     * Manipula o sorteio completo
     */
    const handleCompleteDraw = () => {
        if (state.participants.length < config.minParticipants) {
            showError(messages.minParticipants);
            return;
        }

        try {
            const pairs = generateSecretSantaPairs();
            if (pairs) {
                displayCompleteResult(pairs);
                state.isDrawn = true;
            } else {
                showError(messages.drawError);
            }
        } catch (error) {
            console.error('Erro no sorteio completo:', error);
            showError(messages.drawError);
        }
    };

    /**
     * Retorna um participante aleatório
     * @returns {string} Nome do participante sorteado
     */
    const getRandomParticipant = () => {
        const randomIndex = Math.floor(Math.random() * state.participants.length);
        return state.participants[randomIndex];
    };

    /**
     * Gera pares para o amigo secreto
     * @returns {Array|null} Array de pares ou null se falhar
     */
    const generateSecretSantaPairs = () => {
        let attempts = 0;
        
        while (attempts < config.maxRetries) {
            const givers = [...state.participants];
            const receivers = shuffleArray([...state.participants]);
            const pairs = [];
            let isValid = true;
            
            for (let i = 0; i < givers.length; i++) {
                if (givers[i] === receivers[i]) {
                    isValid = false;
                    break;
                }
                pairs.push({
                    giver: givers[i],
                    receiver: receivers[i]
                });
            }
            
            if (isValid) {
                return pairs;
            }
            
            attempts++;
        }
        
        return null;
    };

    /**
     * Embaralha um array usando Fisher-Yates
     * @param {Array} array - Array a ser embaralhado
     * @returns {Array} Array embaralhado
     */
    const shuffleArray = (array) => {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    };

    /**
     * Manipula a limpeza da lista
     */
    const handleClearList = () => {
        if (state.participants.length === 0) {
            showInfo('A lista já está vazia!');
            return;
        }

        if (confirm(messages.confirmClear)) {
            clearAll();
        }
    };

    /**
     * Limpa todos os dados
     */
    const clearAll = () => {
        state.participants = [];
        state.isDrawn = false;
        updateUI();
        showSuccess('Lista limpa com sucesso!');
        elements.input?.focus();
    };

    /**
     * Manipula mudanças no input
     */
    const handleInputChange = () => {
        const hasValue = elements.input.value.trim().length > 0;
        if (elements.buttons.add) {
            elements.buttons.add.disabled = !hasValue;
        }
    };

    /**
     * Atualiza toda a interface
     */
    const updateUI = () => {
        updateParticipantsList();
        updateButtonStates();
        clearResults();
    };

    /**
     * Atualiza a lista de participantes
     */
    const updateParticipantsList = () => {
        if (!elements.participantsList) return;

        elements.participantsList.innerHTML = '';

        state.participants.forEach((participant, index) => {
            const listItem = createParticipantListItem(participant, index);
            elements.participantsList.appendChild(listItem);
        });
    };

    /**
     * Cria item da lista de participantes
     * @param {string} name - Nome do participante
     * @param {number} index - Índice do participante
     * @returns {HTMLElement} Item da lista
     */
    const createParticipantListItem = (name, index) => {
        const li = document.createElement('li');
        li.setAttribute('role', 'listitem');
        
        const nameSpan = document.createElement('span');
        nameSpan.textContent = name;
        nameSpan.setAttribute('aria-label', `Participante: ${name}`);
        
        const removeButton = document.createElement('button');
        removeButton.innerHTML = '×';
        removeButton.className = 'remove-button';
        removeButton.setAttribute('aria-label', `Remover ${name} da lista`);
        removeButton.setAttribute('type', 'button');
        removeButton.addEventListener('click', () => removeParticipant(index));
        
        li.appendChild(nameSpan);
        li.appendChild(removeButton);
        
        return li;
    };

    /**
     * Atualiza estado dos botões
     */
    const updateButtonStates = () => {
        const hasParticipants = state.participants.length > 0;
        const hasMinParticipants = state.participants.length >= config.minParticipants;
        
        if (elements.buttons.singleDraw) {
            elements.buttons.singleDraw.disabled = !hasParticipants;
        }
        
        if (elements.buttons.completeDraw) {
            elements.buttons.completeDraw.disabled = !hasMinParticipants;
        }
        
        if (elements.buttons.clear) {
            elements.buttons.clear.disabled = !hasParticipants;
        }
    };

    /**
     * Limpa resultados
     */
    const clearResults = () => {
        if (elements.resultContainer) {
            elements.resultContainer.innerHTML = '';
            elements.resultContainer.style.display = 'none';
        }
    };

    /**
     * Exibe resultado do sorteio simples
     * @param {string} winner - Nome do vencedor
     */
    const displaySingleResult = (winner) => {
        const resultHTML = `
            <div class="single-result">
                <h3>${messages.singleDrawTitle}</h3>
                <p><strong>${winner}</strong></p>
            </div>
        `;
        
        showResult(resultHTML);
    };

    /**
     * Exibe resultado do sorteio completo
     * @param {Array} pairs - Array de pares
     */
    const displayCompleteResult = (pairs) => {
        const pairsHTML = pairs
            .map(pair => `<li><strong>${pair.giver}</strong> tirou <strong>${pair.receiver}</strong></li>`)
            .join('');
        
        const resultHTML = `
            <h3>${messages.completeDrawTitle}</h3>
            <ul>
                ${pairsHTML}
            </ul>
        `;
        
        showResult(resultHTML);
    };

    /**
     * Exibe resultado na interface
     * @param {string} html - HTML do resultado
     */
    const showResult = (html) => {
        if (elements.resultContainer) {
            elements.resultContainer.innerHTML = html;
            elements.resultContainer.style.display = 'block';
            
            // Animação suave
            elements.resultContainer.style.opacity = '0';
            setTimeout(() => {
                elements.resultContainer.style.opacity = '1';
            }, config.animationDelay);
            
            // Scroll suave para o resultado
            elements.resultContainer.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'nearest' 
            });
        }
    };

    /**
     * Exibe mensagem de erro
     * @param {string} message - Mensagem de erro
     */
    const showError = (message) => {
        alert(`❌ ${message}`);
    };

    /**
     * Exibe mensagem de sucesso
     * @param {string} message - Mensagem de sucesso
     */
    const showSuccess = (message) => {
        console.log(`✅ ${message}`);
        // Em uma aplicação real, usaria um toast/notification
    };

    /**
     * Exibe mensagem informativa
     * @param {string} message - Mensagem informativa
     */
    const showInfo = (message) => {
        alert(`ℹ️ ${message}`);
    };

    /**
     * API pública do módulo
     */
    return {
        init,
        // Métodos públicos para testes ou uso externo
        getParticipants: () => [...state.participants],
        getParticipantsCount: () => state.participants.length,
        isDrawCompleted: () => state.isDrawn
    };
})();

// Inicialização quando DOM estiver pronto
document.addEventListener('DOMContentLoaded', () => {
    AmigoSecretoApp.init();
});

// Exporta para uso em testes (se necessário)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AmigoSecretoApp;
}
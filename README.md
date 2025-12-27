# JasperReports Centralized Manager

Sistema web para gerenciamento centralizado de relatórios JasperReports (.jasper e .jrxml).

## 🚀 Quick Start

### Pré-requisitos
- Node.js 18+
- MySQL 8+
- npm ou yarn

### 1. Configurar Banco de Dados

Crie o banco de dados no MySQL:
```sql
CREATE DATABASE relatorios_db;
```

### 2. Configurar Variáveis de Ambiente

Edite o arquivo `.env` na raiz do projeto com suas credenciais:
```env
# Database
MYSQL_HOST=localhost
MYSQL_USER=root
MYSQL_PASSWORD=sua_senha
MYSQL_DATABASE=relatorios_db
MYSQL_PORT=3306

# Server
PORT=3000
NODE_ENV=development

# JWT
JWT_SECRET=your-super-secret-key-change-in-production
JWT_EXPIRES_IN=1d
JWT_REFRESH_EXPIRES_IN=7d

# CORS - Use * for development to allow LAN access
CORS_ORIGIN=*

# Gemini AI (opcional - para chat com IA)
GEMINI_API_KEY=sua_chave_gemini
```

### 3. Instalar Dependências

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 4. Inicializar Banco e Criar Usuários

```bash
cd backend
npm run seed
```

Isso criará:
- **Admin**: admin@example.com / admin123
- **Developer**: dev@example.com / dev123
- **Suporte**: suporte@example.com / suporte123
- **QA**: qa@example.com / qa123
- 2 clientes de teste

### 5. Iniciar os Servidores

```bash
# Terminal 1 - Backend (porta 3000)
cd backend
npm run dev

# Terminal 2 - Frontend (porta 5173)
cd frontend
npm run dev
```

Acesse: http://localhost:5173

---

## 📋 Funcionalidades

### Atores e Permissões

| Ator          | Permissões                                                            |
| ------------- | --------------------------------------------------------------------- |
| **Developer** | Upload de relatórios, criar versões, gerenciar clientes, fazer deploy |
| **Support**   | Visualizar relatórios (conforme visibilidade), fazer deploy           |
| **QA**        | Visualizar relatórios e detalhes (somente leitura)                    |
| **Admin**     | Todas as permissões + gerenciamento de usuários                       |

### Módulos

- **📄 Relatórios**: Upload, versionamento, classificação (Global/Exclusivo), controle de visibilidade para suporte
- **🏢 Clientes**: Gestão de clientes com chaves de atualização (Client Keys), tipo de plataforma, versão ativa
- **🚀 Deploy**: Distribuição de versões para clientes
- **📡 Publicação FTP**: Publicação de atualizações para servidor FTP legado
- **📊 Auditoria**: Logs de todas as operações do sistema
- **🤖 Chat com IA**: Assistente inteligente para busca de relatórios (Gemini)
- **👥 Usuários**: Gerenciamento de usuários, alteração de senha

### Recursos Adicionais

- ✅ Paginação e scroll em todas as tabelas
- ✅ Busca/filtro em listagens
- ✅ Download de arquivos funcionais e fonte por versão
- ✅ Edição de relatórios, versões e clientes
- ✅ Validação de versões duplicadas
- ✅ Armazenamento de arquivos no banco de dados (BLOB)
- ✅ Acesso via rede local (LAN)

### API Pública (para ERPs)

```bash
# Download do relatório
GET /api/report/{nome_relatorio}
Header: X-Client-Key: CLI-XXXXXX

# Download do fonte .jrxml
GET /api/report/{nome_relatorio}/source
Header: X-Client-Key: CLI-XXXXXX
```

#### Lógica de Fallback
1. Verifica deploy específico para o cliente
2. Se não existe, usa deploy global
3. Se não existe, retorna 404

---

## 🏗️ Estrutura do Projeto

```
├── backend/
│   └── src/
│       ├── config/          # Configurações (env, database)
│       ├── modules/         # Módulos de negócio
│       │   ├── users/       # Autenticação e usuários
│       │   ├── reports/     # Relatórios e versões
│       │   ├── clients/     # Clientes
│       │   ├── deployments/ # Deploy de versões
│       │   ├── delivery/    # API pública para ERPs
│       │   ├── publish/     # Publicação FTP
│       │   ├── chat/        # Chat com IA (Gemini)
│       │   └── audit/       # Auditoria
│       └── shared/          # Middleware, utils
├── frontend/
│   └── src/
│       ├── components/      # Componentes React reutilizáveis
│       ├── contexts/        # Auth Context
│       ├── pages/           # Páginas da aplicação
│       ├── services/        # Chamadas à API
│       └── types/           # Tipos TypeScript
└── .env                     # Configurações de ambiente
```

---

## 🔧 Tecnologias

- **Backend**: Node.js, Express, TypeScript, MySQL
- **Frontend**: React, TypeScript, Vite
- **Autenticação**: JWT (access + refresh tokens)
- **Validação**: Zod
- **IA**: Google Gemini (RAG para busca de relatórios)
- **Armazenamento**: MySQL BLOB (arquivos no banco de dados)

---

## 📝 Notas

- Os arquivos de relatório são armazenados no banco de dados MySQL usando LONGBLOB
- O chat com IA requer uma chave válida do Google Gemini
- A aplicação pode ser acessada pela rede local configurando `CORS_ORIGIN=*`
- Para ambiente de produção, altere `JWT_SECRET` e configure `CORS_ORIGIN` adequadamente

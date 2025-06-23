# Frontend - ESG Analysis Platform

This directory (`esg-analysis-platform`) contains the Next.js frontend application for the ESG Analysis Platform.

## Overview

The frontend provides a user-friendly interface for interacting with the ESG analysis tools. Users can register, log in, upload documents, chat about document content, and view generated ESG reports and analyses.

## Technology Stack

*   **Framework**: Next.js (using App Router)
*   **Language**: TypeScript
*   **UI Components**: ShadCN/UI
    *   Built on Radix UI Primitives
    *   Includes components like Tables, Forms, Buttons, Toasts, Dialogs, etc.
*   **Styling**: Tailwind CSS
*   **State Management**: Zustand (inferred from `store/` directory and usage like `useUserStore`, `useEmailStore`, `useFileStateStore`)
*   **API Communication**: Axios (via a custom instance in `lib/api.ts`)
*   **Charting**: (If applicable, e.g., Recharts, Chart.js - `esg-chart.tsx` implies this)
*   **PDF Generation (Client-Side for Export)**: jsPDF, html2canvas, jspdf-autotable

## Project Structure

*   **`app/`**: Core routing and layout structure for the Next.js App Router.
    *   `layout.tsx`: Root layout.
    *   `page.tsx`: Main landing/dashboard page.
    *   Other route groups and pages (e.g., `(auth)/login/page.tsx`).
*   **`components/`**: Reusable React components.
    *   `ui/`: ShadCN/UI components.
    *   `analysis/`: Components related to displaying ESG analysis (e.g., `esg-performance-dashboard.tsx`, `esg-table.tsx`, `esg-chart.tsx`).
    *   `document/`: Components for document ingestion and chat (e.g., `document-ingestion.tsx`).
    *   `dashboard/`: Components for the main dashboard layout.
    *   `auth/`: Authentication-related components (e.g., login/register forms).
*   **`lib/`**:
    *   `utils.ts`: Utility functions (e.g., `cn` for Tailwind class merging).
    *   `api.ts`: Customized Axios instance for backend communication, including interceptors for request/response handling (e.g., duplicate request cancellation, auth headers).
*   **`store/`**: Zustand store definitions for global state management (e.g., user info, email, active file state).
*   **`hooks/`**: Custom React hooks (e.g., `use-toast.ts`).
*   **`public/`**: Static assets like images, fonts.
*   **`styles/`**: Global styles (though most styling is via Tailwind CSS).
*   **Configuration Files**:
    *   `package.json`: Project dependencies and scripts.
    *   `next.config.js`: Next.js configuration.
    *   `tailwind.config.ts`: Tailwind CSS configuration.
    *   `tsconfig.json`: TypeScript configuration.
    *   `postcss.config.js`: PostCSS configuration.
    *   `components.json`: ShadCN/UI configuration.

## Getting Started

### Prerequisites

*   Node.js (latest LTS version recommended, e.g., v18 or v20+)
*   npm or yarn (or pnpm)
*   A running instance of the backend (`esg-analysis-backend`) API. See the backend's README for setup instructions.

### Setup and Running

1.  **Navigate to the frontend directory:**
    ```bash
    cd esg-analysis-platform
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    # OR
    # yarn install
    # OR
    # pnpm install
    ```

3.  **Set up environment variables:**
    *   Create a `.env.local` file in the root of this frontend directory (`esg-analysis-platform/.env.local`).
    *   Add the following environment variable, pointing to your running backend:
        ```env
        NEXT_PUBLIC_BACKEND_URL=http://localhost:8000 
        ```
        (Adjust if your backend runs on a different URL or port).

4.  **Run the development server:**
    ```bash
    npm run dev
    # OR
    # yarn dev
    # OR
    # pnpm dev
    ```
    This will start the Next.js development server, typically at `http://localhost:3000`.

5.  **Open your browser** and navigate to `http://localhost:3000`.

### Building for Production

To create a production build:

```bash
npm run build
# OR
# yarn build
# OR
# pnpm build
```
This will generate an optimized production build in the `.next` directory.

To run the production build locally (after building):

```bash
npm run start
# OR
# yarn start
# OR
# pnpm start
```

## Key Features Implemented

*   User registration and login.
*   Document upload interface.
*   Chat interface (`DocumentIngestion` component) for querying uploaded documents.
*   Display of chat history and sessions.
*   ESG Performance Dashboard (`ESGPerformanceDashboard` component) which dynamically fetches and displays detailed ESG analysis using tables and potentially charts.
*   On-demand generation of detailed ESG reports by calling a dedicated backend endpoint.
*   Client-side PDF export of reports.
*   Toast notifications for user feedback.

## Available Scripts

Refer to the `scripts` section in `package.json`. Common scripts include:

*   `dev`: Starts the development server.
*   `build`: Creates a production build.
*   `start`: Starts the production server (after building).
*   `lint`: Runs ESLint for code analysis.

## State Management

Global state (e.g., user authentication status, user information, active file) is managed using Zustand. Store definitions can be found in the `store/` directory.

## API Communication

All communication with the backend API is handled through a custom Axios instance defined in `lib/api.ts`. This instance includes interceptors for:
*   Automatically attaching JWT tokens to outgoing requests.
*   Handling common API errors.
*   Preventing duplicate requests.

## Environment Variables

*   `NEXT_PUBLIC_BACKEND_URL`: The base URL for the backend API (e.g., `http://localhost:8000`). This needs to be accessible by the client-side, hence the `NEXT_PUBLIC_` prefix.

## Further Development

*   (List any planned features or areas for improvement for the frontend.)
*   (Consider adding more detailed component documentation if needed.) 
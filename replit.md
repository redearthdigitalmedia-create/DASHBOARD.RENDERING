# Overview

This is a project management web application for Rendering Studio Dashboard, specifically designed to track and manage rendering, floorplan, site plan, and virtual staging projects. The application provides a complete CRUD interface for project management with features including project forms, data tables, reporting, and CSV export functionality. Built as a full-stack application with a React frontend and Express backend, it uses PostgreSQL for data persistence and includes a comprehensive UI component library.

## Recent Changes (January 2025)
- **Dashboard Implementation**: Transformed Reports page to "Dashboard" with live financial metrics including Year to Date Revenue Net and Month to Date Revenue Net calculations
- **Revenue Calculations**: Implemented Quote minus Production Cost calculations for projects with COMPLETE and REVISIONS status, filtered by delivery dates
- **Table UI Optimization**: Made table significantly more compact with smaller fonts (text-xs), reduced padding, and tighter spacing for better screen viewing
- **Sticky Headers**: Implemented fixed column headers that remain visible when scrolling through project data
- **Order Group Visualization**: Added bold blue border brackets around complete order groups with alternating background colors for easy identification
- **Multiple Assets Support**: Enhanced support for multiple job types under single order numbers with proper grouping and visual organization
- **Job Type Filter**: Added comprehensive job type filtering dropdown alongside existing status and manager filters
- **Automatic Daily Excel Export**: Implemented automated daily data preparation at 6:00 AM with complete project data including financial metrics and production percentages
- **Google Sheets Integration**: Set up Google Apps Script integration for automatic daily imports at 6:30 AM, bypassing OAuth2 requirements
- **Red Earth Marketing Branding**: Integrated company logo across all application pages with consistent header component for professional branding
- **Virtual Staging Enhancement**: Added comprehensive image count options for Virtual Staging job type (One through Six or More Images) with three-tier option detail system
- **Excel Import System**: Built comprehensive Excel/CSV import functionality with automatic order number generation, intelligent column mapping, complex file structure handling, and detailed error reporting
- **Service Agreement Auto-Population**: Implemented complete Service Agreement document generation system with auto-populated client name, date, job specifications, and quote amounts matching provided template
- **Client Email Management**: Added required client email field to project form and data table for Service Agreement delivery
- **Service Agreement Email Delivery**: Built automated email system sending Service Agreements directly to clients with project manager CC'd
- **Service Agreement UI**: Added purple FileSignature icon in Actions column for one-click Service Agreement generation and delivery

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Library**: Comprehensive component system built on Radix UI primitives with shadcn/ui styling
- **Styling**: Tailwind CSS with custom color scheme (red-earth theme) and CSS variables for theming
- **State Management**: TanStack Query (React Query) for server state management and caching
- **Routing**: Wouter for client-side routing
- **Forms**: React Hook Form with Zod validation for type-safe form handling

## Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database ORM**: Drizzle ORM for type-safe database operations
- **API Design**: RESTful API with proper HTTP status codes and error handling
- **Middleware**: Custom logging middleware for API request tracking
- **Development**: Hot reloading with Vite integration in development mode

## Database Schema
- **Primary Entity**: Projects table with comprehensive fields including client information, project details, status tracking, and financial data
- **Conditional Fields**: jobTypeOption and jobTypeOptionDetail for cascading selection functionality
- **Financial Fields**: projectQuote and productionCost (renamed from vendorCost) with decimal precision for accurate financial tracking
- **Enums**: Strongly typed enums for project managers (JOHN, GREG, MOLLY — Megan removed July 2026, her projects reassigned to John), job types (RENDERINGS, FLOORPLANS, SITE_PLANS, VIRTUAL_STAGING), and project status workflow
- **Data Types**: Proper typing with decimals for currency, dates for project tracking, and text fields for flexible content
- **Auto-population**: Business logic for automatically setting dates based on status changes

## Data Storage Solution
- **Database**: User-owned Neon PostgreSQL project (created July 2026 after the old Replit-managed and Render/Neon databases both lost credentials). Connection string stored in the `APP_DATABASE_URL` secret.
- **IMPORTANT — connection variable**: The app reads `APP_DATABASE_URL` first (see `server/db.ts`). Replit force-injects its own `DATABASE_URL` pointing at a broken built-in database, so `DATABASE_URL` must NOT be relied on in the Replit workspace. On Render, `DATABASE_URL` still works as a fallback.
- **IMPORTANT — schema pushes**: `drizzle.config.ts` reads `DATABASE_URL`, so a plain `npm run db:push` targets the wrong (dead) database. Always run: `DATABASE_URL="$APP_DATABASE_URL" npm run db:push`
- **Data history**: Data from Oct 2025–May 2026 was lost with the old databases; current data was re-imported from a Sept 2025 Excel backup via `scripts/import-backup.ts` (one-time script, guarded against re-run). Imported rows have no client email.
- **Migrations**: Drizzle Kit schema pushes (with the override above)
- **Connection Management**: Environment-based configuration with connection pooling for production scalability

## Authentication & Authorization
- **Current State**: Basic session handling infrastructure in place with connect-pg-simple for session storage
- **User Schema**: Prepared user table structure for future authentication implementation
- **Security**: Environment variable validation and error handling for database connections

## Project Workflow Management
- **Status Tracking**: Seven-stage project lifecycle from QUOTE through COMPLETE with REVISIONS handling
- **Business Logic**: Automatic date population when projects move to MODELING_WORKING (start date) and INVOICE_SENT (delivery date)
- **Conditional Fields**: Multi-level dynamic form fields with job type → job type option → job type option detail cascading
- **Option Detail Logic**: Complete cascading options for all job types:
  - **Renderings**: Exterior (3 options), Interior (3 options), Animation (4 options)
  - **Floorplans**: Black and White (3 options), Colored (3 options), Dollhouse (3 options)  
  - **Site Plans**: Site plan JPG (3 options), With Interactive Map (3 options)
  - **Virtual Staging**: Six image count options (One through Six or More Images) with staging quality levels

## Reporting & Export Features
- **Automated Daily Export**: Scheduled upload to Google Sheets every day at 6:00 AM with complete project data
- **Manual Export**: On-demand export functionality via API endpoint for testing and immediate data access
- **Data Export**: CSV generation with comprehensive project data including financial metrics
- **Reporting Dashboard**: Statistical summaries with active projects, revenue tracking, and status-based filtering
- **Date Range Filtering**: Support for daily, weekly, monthly, and custom date range reports
- **Google Sheets Integration**: Direct API integration for seamless data synchronization with external spreadsheets
- **Enhanced Display**: 
  - Job types shown as colored badges (blue for Renderings, green for Floorplans, purple for Site Plans, orange for Virtual Staging)
  - Job type options displayed as black text on gray background
  - Job type option details displayed as black text on white background with borders
  - Production percentage calculation showing cost efficiency (Production Cost ÷ Quote × 100)
- **Financial Analysis**: Automated production cost percentage calculations for budget tracking

## External Dependencies

- **Database**: Neon PostgreSQL serverless database with WebSocket support
- **UI Components**: Radix UI primitives for accessible, unstyled components
- **Styling**: Tailwind CSS for utility-first styling approach
- **Icons**: Lucide React for consistent iconography
- **Date Handling**: date-fns library for date manipulation and formatting
- **Development Tools**: Replit-specific plugins for development environment integration
- **Form Validation**: Zod for runtime type checking and validation schemas
- **Carousel**: Embla Carousel for any future slideshow functionality
- **Development Environment**: Replit-optimized with specific Vite plugins and error handling
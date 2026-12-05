
# Shannon Yardley — PR & Communications Portfolio

A custom-designed and developed portfolio website for Shannon Yardley, a Public Relations & Communications professional. The website showcases professional experience, skills, education, and multimedia work samples while providing potential employers and clients with a direct means of contact.

Originally developed as a lightweight, static website, the project evolved into a data-driven website with an integrated Git-based content management system (CMS), custom visual design tools, and a multi-environment deployment workflow.

The architecture enables the client to independently manage website content, portfolio projects, media, and visual settings without requiring programming knowledge or direct modification of source code.

**Live site:** [shannonyardley.com](https://shannonyardley.com)

---

## Pages

| Page | Description |
|------|-------------|
| Home | Professional introduction, customizable hero imagery, and call to action |
| About | Professional background, biography, experience, and imagery |
| Portfolio | Dynamic collection of categorized projects, multimedia work samples, social media content, and downloadable documents |
| Skills & Education | Customizable skill cards, competencies, education, and qualifications |
| Contact | Contact information, social links, and an interactive contact form with spam protection |

---

## Built With

### Front-End Development

- **HTML5** — semantic markup and accessible page structure
- **CSS3** — responsive layouts, reusable styling, custom properties, and animations
- **Vanilla JavaScript** — dynamic content rendering, interactive components, and client-side functionality
- **[Bootstrap Icons](https://icons.getbootstrap.com/)** — configurable iconography
- **[Google Fonts](https://fonts.google.com/)** — web typography

### Back-End & Content Management

- **PHP** — server-side functionality supporting custom content management integrations
- **JSON** — structured content storage and design configuration
- **YAML** — CMS configuration and automated deployment workflows
- **[Pages CMS](https://pagescms.org/)** — Git-based content and media management
- **[Pages CMS API](https://app.pagescms.org/api/v1)** — integration with custom administrative functionality

### Third-Party Services

- **[Formspree](https://formspree.io)** — contact form processing and email delivery
- **[Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/)** — automated spam and bot protection
- **[Cloudflare](https://www.cloudflare.com/)** — DNS management and website security
- **[Hostinger](https://www.hostinger.com/)** — web hosting

### Version Control & Deployment

- **Git** — distributed version control and branch management
- **[GitHub](https://github.com/)** — source code and content repository
- **GitHub Actions** — automated deployment workflows and CI/CD
- **FTP Deploy Action** — deployment to hosted environments

The website maintains a lightweight architecture without relying on a JavaScript framework, traditional database, or front-end build pipeline.

---

## Features

### Website & User Experience

- Fully responsive layouts for mobile, tablet, and desktop devices
- Dynamic, data-driven page content
- Reusable visual components and consistent styling
- Categorized portfolio projects and multimedia work samples
- Image galleries and downloadable PDF documents
- Grouped social media posts with platform-specific screenshots and external links
- AJAX contact form with loading, success, and error feedback
- Smooth scrolling and scroll-triggered animations
- Responsive navigation and mobile menu

### Content Management

- Git-based CMS with a user-friendly editing interface
- Structured JSON content separated from presentation logic
- Custom YAML schemas defining editable fields and content collections
- Rich-text editing with support for formatting, hyperlinks, and lists
- Independent creation, modification, and organization of portfolio projects
- Centralized image and document management
- Reorderable content collections
- Configurable page headings, descriptions, buttons, and navigation destinations
- Editable site-wide information and SEO metadata

### Visual Design Customization

- Custom visual design editor integrated into the preview environment
- Global and page-specific design settings
- Configurable typography, colors, and visual presentation
- Customizable hero imagery and responsive image placement
- Interactive Bootstrap icon selection
- Configurable icon colors with automatic contrast handling
- Persistent design settings stored in JSON
- Ability to preview visual changes before production deployment

### Accessibility & SEO

- Semantic HTML and ARIA attributes
- Configurable image alternative text
- Responsive content presentation
- Color contrast considerations
- Configurable page titles and meta descriptions
- Open Graph and Twitter Card metadata
- Canonical URLs
- JSON-LD structured data
- XML sitemap and robots.txt

---

## Content Management Architecture

The website uses a Git-based content management architecture powered by Pages CMS. Rather than relying on a traditional database-backed CMS, website content is stored in structured JSON files within the GitHub repository.

Pages CMS provides an administrative interface generated from a custom `.pages.yml` configuration file. This configuration defines editable fields, content collections, media directories, field requirements, and relationships between content elements.

Website content is loaded and rendered dynamically, allowing the client to update information without modifying the underlying HTML, CSS, or JavaScript.

### Content Structure

Website content is organized into individual JSON files and collections, including:

- Homepage content
- About page content
- Skills and education
- Contact information and form labels
- Portfolio page content
- Individual portfolio projects
- Global site settings
- SEO and social sharing metadata
- Visual design configuration

This separation of content and presentation improves maintainability, reduces repetitive code, and allows content updates to occur independently of application development.

### Portfolio Management

Portfolio projects are managed as individual JSON entries through a dedicated CMS collection.

Each project can contain structured information and multimedia content, including:

- Project title, category, role, and date range
- Rich-text project descriptions
- Images and galleries
- Image captions and alternative text
- Downloadable documents
- Grouped social media posts
- Optional social media post titles
- Platform-specific screenshots and external links
- Publication status

The flexible content model accommodates different types of public relations and communications work without requiring a separate page template for each project.

### Custom Visual Design Editor

A custom visual design editor extends the standard Pages CMS editing experience by providing a more intuitive interface for managing the website's appearance.

The editor allows the client to configure global styling and individual page design overrides while reviewing changes within the protected preview environment.

Design configurations are stored separately from page content, allowing visual updates to persist across deployments without requiring direct modification of the core stylesheet.

---

## Project Structure

The following represents the primary organization of the project:

```text
sy-pr-porfolio/
├── index.html
├── about.html
├── contact.html
├── skills.html
├── sitemap.xml
├── robots.txt
├── .pages.yml
├── portfolio/
│   └── index.html
├── content/
│   ├── home.json
│   ├── about.json
│   ├── skills.json
│   ├── contact.json
│   ├── portfolio.json
│   ├── design.json
│   └── projects/
│       └── [individual project files]
├── css/
│   └── [stylesheets]
├── js/
│   └── [JavaScript modules and scripts]
├── assets/
│   ├── images/
│   └── downloads/
└── .github/
    └── workflows/
        └── [deployment workflows]
```

Content, styling, application functionality, and media assets are organized separately to support maintainability and future expansion.

---

## Branching Strategy

The repository uses three dedicated branches to separate application development, client content management, and production releases.

| Branch | Environment | Purpose |
|--------|-------------|---------|
| `dev` | Development | Feature development, bug fixes, CMS configuration updates, and technical improvements |
| `preview` | Client Preview | Content management, visual customization, integration testing, and pre-production review |
| `main` | Production | Approved website content and stable application code |

### Development (`dev`)

The development branch is used for implementing new features, maintaining existing functionality, updating CMS schemas, and testing technical changes without directly affecting the client preview or production website.

### Client Preview (`preview`)

The preview branch serves as the primary content editing and review environment.

Pages CMS and the custom visual design editor are configured to save client changes to this branch. The preview website is hosted separately from the production website and protected from public access.

This allows the client to review content, portfolio projects, and visual changes before publication.

### Production (`main`)

The production branch contains the approved version of the website. Changes merged into this branch are automatically deployed to the public-facing website.

Client-facing CMS editing is disabled on this branch to prevent accidental direct publication through the CMS.

---

## Collaborative Development & Publishing Workflow

The branching architecture allows the developer and client to work independently while maintaining a controlled production release process.

- The developer implements technical changes on `dev`.
- The client manages website content and visual settings on `preview`.
- Development changes are integrated into `preview` for testing and review.
- Approved content and application changes are merged into `main`.
- Published changes are synchronized back into the development workflow to maintain branch consistency.

```mermaid
flowchart TD
    A[Developer] --> B[dev]
    C[Client] --> D[Pages CMS / Visual Design Editor]
    D --> E[preview]
    B -->|Integrate development changes| E
    E --> F[Protected Preview Website]
    F --> G[Review and Approval]
    G -->|Publish| H[main]
    H --> I[Production Website]
    H -->|Synchronize approved changes| B
```

### Environment-Specific CMS Configuration

The `.pages.yml` configuration is intentionally different between environments.

The `preview` branch contains the active CMS schema, including content collections, media management, and editable fields.

The `main` and `dev` branches contain disabled CMS configurations to prevent direct content editing through Pages CMS outside the designated client environment.

These environment-specific configurations are preserved during branch merges.

---

## Deployment

The website uses GitHub Actions to automate deployment to Hostinger.

| Environment | Source Branch | Deployment Target |
|-------------|---------------|-------------------|
| Client Preview | `preview` | Protected preview website |
| Production | `main` | shannonyardley.com |

Changes pushed to the corresponding deployment branches trigger automated publishing through GitHub Actions.

The development branch remains separate from the hosted client and production environments.

FTP credentials and other sensitive deployment configuration are managed through GitHub Actions secrets rather than being embedded in the application source code.

This workflow reduces manual deployment requirements while maintaining separation between development, content review, and production releases.

---

## Security & Access Management

- Protected client preview environment
- Environment-specific CMS configurations
- Client CMS editing restricted to the preview workflow
- Controlled production publishing through Git branch integration
- Cloudflare Turnstile protection for contact form submissions
- Secure storage of deployment credentials
- Separation of administrative functionality from the public-facing website

---

## Development Objectives

This project was designed to demonstrate how a lightweight, custom-coded website can evolve into a maintainable, client-managed platform without introducing the overhead of a traditional CMS or complex front-end framework.

Key development objectives include:

- Maintaining a lightweight application architecture
- Separating content, presentation, and application functionality
- Providing an intuitive content management experience for non-technical users
- Extending an existing CMS through custom functionality
- Supporting independent developer and client workflows
- Establishing a repeatable, controlled deployment process
- Prioritizing accessibility, responsive design, and maintainability
- Minimizing ongoing infrastructure and maintenance costs

---

## Design & Development

Designed and developed by [Illymakes](https://illymakes.com/).

**Developer GitHub:** [github.com/illymakes](https://github.com/illymakes)
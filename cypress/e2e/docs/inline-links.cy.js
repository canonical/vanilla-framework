describe('documentation inline links', () => {
  it('underlines inline prose and list links on /docs while preserving button and navigation link styles', () => {
    cy.visit('/docs');

    cy.get('.l-docs__main main p a[href="/docs/building-vanilla"]').should('have.css', 'text-decoration-line', 'underline');
    cy.get('.l-docs__main main li a[href*="matrix.to"]').should('have.css', 'text-decoration-line', 'underline');
    cy.get('.l-docs__main main p a[href="/docs/building-vanilla"]').focus().should('have.css', 'text-decoration-line', 'underline');

    cy.get('.l-docs__main main a.p-button--positive').should('have.css', 'text-decoration-line', 'none');
    cy.get('header .p-navigation__link').first().should('have.css', 'text-decoration-line', 'none');
    cy.get('aside .p-side-navigation__link').first().should('have.css', 'text-decoration-line', 'none');
    cy.get('footer a').first().should('have.css', 'text-decoration-line', 'none');
  });

  it('underlines documentation table and prose links while preserving component tabs', () => {
    cy.visit('/docs/whats-new');

    cy.get('.l-docs__main main table a').first().should('have.css', 'text-decoration-line', 'underline');

    cy.visit('/docs/patterns/links');

    cy.get('.l-docs__title .p-tabs__link').first().should('have.css', 'text-decoration-line', 'none');
    cy.get('.l-docs__main main p a').first().should('have.css', 'text-decoration-line', 'underline');
  });
});

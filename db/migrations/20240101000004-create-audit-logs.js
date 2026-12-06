'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('app_audit_logs', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      user_oid: { type: Sequelize.STRING(64), allowNull: true },
      tenant_id: { type: Sequelize.STRING(64), allowNull: true },
      http_method: { type: Sequelize.STRING(10), allowNull: false },
      path: { type: Sequelize.STRING(512), allowNull: false },
      status_code: { type: Sequelize.INTEGER, allowNull: false },
      ip_address: { type: Sequelize.STRING(64), allowNull: true },
      duration_ms: { type: Sequelize.INTEGER, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('app_audit_logs', ['tenant_id', 'created_at'], {
      name: 'app_audit_logs_tenant_ix',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('app_audit_logs');
  },
};

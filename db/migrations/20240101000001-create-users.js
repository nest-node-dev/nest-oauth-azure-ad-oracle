'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('app_users', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      oid: { type: Sequelize.STRING(64), allowNull: false },
      tenant_id: { type: Sequelize.STRING(64), allowNull: false },
      upn: { type: Sequelize.STRING(320), allowNull: true },
      email: { type: Sequelize.STRING(320), allowNull: true },
      display_name: { type: Sequelize.STRING(256), allowNull: true },
      last_login_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('app_users', ['oid', 'tenant_id'], {
      unique: true,
      name: 'app_users_oid_tenant_uq',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('app_users');
  },
};

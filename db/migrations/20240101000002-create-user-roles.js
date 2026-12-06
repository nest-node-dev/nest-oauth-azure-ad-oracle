'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('app_user_roles', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'app_users', key: 'id' },
        onDelete: 'CASCADE',
      },
      role: { type: Sequelize.STRING(128), allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('app_user_roles', ['user_id', 'role'], {
      unique: true,
      name: 'app_user_roles_user_role_uq',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('app_user_roles');
  },
};

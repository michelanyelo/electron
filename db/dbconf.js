const { Sequelize, DataTypes, QueryTypes } = require("sequelize");

const db = {};
// SEQUELIZE LIB
db.sequelize = Sequelize;
db.queryTypes = QueryTypes;

const connect_db = () => {
  return new Promise(async (resolve, reject) => {
    try {
      db.sequelize = new Sequelize(
        "DATA_OPERACION",
        "sis_etiquetado",
        "SeT++26%*",
        {
          // host: '192.168.5.243',
          host: "190.3.169.49",
          port: 1433,
          dialect: "mssql",
          dialectOptions: {
            options: {
              // Your tedious options here
              useUTC: false,
              dateFirst: 1,
              connectTimeout: 90000,
            },
          },
          timezone: "America/Santiago",
          pool: {
            max: 5,
            idle: 30000,
            acquire: 60000,
          },
        }
      );

      await db.sequelize.authenticate();
      resolve(true);
      console.log("Connection has been established successfully.");
    } catch (error) {
      console.error("Unable to connect to the database:", error);
      reject(error);
    }
  });
};

const disconnect_db = async () => {
  return new Promise(async (resolve, reject) => {
    try {
      await db.sequelize.close();
      resolve(true);
      console.log("Connection has been close successfully.");
    } catch (error) {
      console.error("Unable to connect to the database:", error);
      reject(error);
    }
  });
};

const connect_db_ptoazul = () => {
  return new Promise(async (resolve, reject) => {
    try {
      db.sequelize = new Sequelize("PUNTOAZUL", "sis_etiquetado", "SeT++26%*", {
        // host: '192.168.5.243',
        host: "190.3.169.49",
        port: 1433,
        dialect: "mssql",
        dialectOptions: {
          options: {
            // Your tedious options here
            useUTC: false,
            dateFirst: 1,
            connectTimeout: 90000,
          },
        },
        timezone: "America/Santiago",
        pool: {
          max: 5,
          idle: 30000,
          acquire: 60000,
        },
      });

      await db.sequelize.authenticate();
      resolve(true);
      console.log("Connection has been established successfully.");
    } catch (error) {
      console.error("Unable to connect to the database:", error);
      reject(error);
    }
  });
};

const disconnect_db_ptoazul = async () => {
  return new Promise(async (resolve, reject) => {
    try {
      await db.sequelize.close();
      resolve(true);
      console.log("Connection has been close successfully.");
    } catch (error) {
      console.error("Unable to connect to the database:", error);
      reject(error);
    }
  });
};

const connect_db_metrica_op = () => {
  return new Promise(async (resolve, reject) => {
    try {
      db.sequelize = new Sequelize("DB_MANTPURAHOJA_DEV2", "mantbd_user", "$PuraHojaMant2024$..", {
        host: "186.103.213.115",
        port: 50800,
        dialect: "mssql",
        dialectOptions: {
          options: {
            useUTC: false,
            dateFirst: 1,
            connectTimeout: 90000,
          },
        },
        timezone: "America/Santiago",
        pool: {
          max: 5,
          idle: 30000,
          acquire: 60000,
        },
      });
      await db.sequelize.authenticate();
      resolve(true);
      console.log("Connection to METRICA_OP has been established successfully.");
    }
    catch (error) {
      console.error("Unable to connect to the database METRICA_OP:", error);
      reject(error);
    }
  });
};

const disconnect_db_metrica_op = async () => {
  return new Promise(async (resolve, reject) => {
    try {
      await db.sequelize.close();
      resolve(true);
      console.log("Connection to METRICA_OP has been close successfully.");
    } catch (error) {
      console.error("Unable to connect to the database METRICA_OP:", error);
      reject(error);
    }
  });
};

module.exports = {
  db,
  connect_db,
  disconnect_db,
  connect_db_ptoazul,
  disconnect_db_ptoazul,
  connect_db_metrica_op,
  disconnect_db_metrica_op,
};

/*SCRIPT PARA PROCESAMIENTO DE DATOS BASE DE DATOS REPORTE DE HURTOS */

/*CREADO POR: ELKIN DAVID BARROS TORRES */

/*Script conteo por categorias*/

/*El primer script agrupa todos los documentos por departamento, contando cuantos hurtos hay en
cada uno, ordenando de mayor a menor y muestra solamente los 10 departamentos más destacados
por número de casos */

db.DatosAnalizados.aggregate([
  {
    $group: {
      _id: "$DEPARTAMENTO",
      total_hurtos: { $sum: 1 }
    }
  },
  { $sort: { total_hurtos: -1 } },
  { $limit: 10 }
])

/*Este segundo script se encarga de extraer el año de la fecha, posteriormente agrupa porcombinación 
de año y tipo de hurto contando cuántos casos hay en cada una de las combinaciones, esto permite
mostrar la evolución temporal de cada modalidad de hurto. */

db.DatosAnalizados.aggregate([
  {
    $addFields: {
      año: { $substr: ["$FECHA HECHO", 6, 4] }
    }
  },
  {
    $group: {
      _id: {
        año: "$año",
        tipo_hurto: "$TIPO DE HURTO"
      },
      cantidad: { $sum: 1 }
    }
  },
  { $sort: { "_id.año": 1, cantidad: -1 } }
])

/*Acumulación de valores */

/*El primer script de suma agrupa según el departamento en donde suma tanto la cantidad como el
conteo de registros, esto permite mostrar la diferencia entre la suma de valores vs el conteo de
documentos, lo que es adecuado para detectar aquellos registros con una cantidad superior a 1  */

db.DatosAnalizados.aggregate([
  {
    $group: {
      _id: "$DEPARTAMENTO",
      total_casos: { $sum: "$CANTIDAD" },
      cantidad_registros: { $sum: 1 }
    }
  },
  { $sort: { total_casos: -1 } },
  { $limit: 8 }
])

/*En este segundo script de suma se hace un primer filtro de documentos en donde se reoportó el tipo de arma utilizado,
para luego agrupar por combinación de deprartamento y arma sumando los casos para identificar que armas predominan en cada región */

db.DatosAnalizados.aggregate([
  {
    $match: {
      "ARMAS MEDIOS": { $ne: "NO REPORTADO" }
    }
  },
  {
    $group: {
      _id: {
        departamento: "$DEPARTAMENTO",
        arma: "$ARMAS MEDIOS"
      },
      total_casos: { $sum: "$CANTIDAD" }
    }
  },
  { $sort: { total_casos: -1 } },
  { $limit: 10 }
])

/*Cálculo de promedios */

/*A través de este script que realiza una extracción de año y mes de la columna fecha, posterior agrupa por mes y año identificando
los días únicos con los reportes, calculando el promedio diario de hurtos y lo divide entre el total de los días con actividad para
mostrar la intensidad criminal por mes */

db.DatosAnalizados.aggregate([
  {
    $addFields: {
      año: { $substr: ["$FECHA HECHO", 6, 4] },
      mes: { $substr: ["$FECHA HECHO", 3, 2] }
    }
  },
  {
    $group: {
      _id: {
        año: "$año",
        mes: "$mes"
      },
      total_dias: { $addToSet: { $substr: ["$FECHA HECHO", 0, 2] } },
      total_hurtos: { $sum: 1 }
    }
  },
  {
    $addFields: {
      promedio_diario: {
        $round: [
          { $divide: ["$total_hurtos", { $size: "$total_dias" }] },
          2
        ]
      }
    }
  },
  { $sort: { "_id.año": 1, "_id.mes": 1 } },
  { $limit: 12 }
])

/*Valores extremos */

/*Mediante este script se identifican los meses con mayor y menos actividad criminal por año, esto también permite
calcular el promedio mensual y total de meses con datos, revalando la estacionalidad de los hurtos. */


db.DatosAnalizados.aggregate([
  {
    $addFields: {
      año: { $substr: ["$FECHA HECHO", 6, 4] },
      mes: { $substr: ["$FECHA HECHO", 3, 2] }
    }
  },
  {
    $group: {
      _id: {
        año: "$año",
        mes: "$mes"
      },
      total_reportes: { $sum: 1 }
    }
  },
  {
    $group: {
      _id: "$_id.año",
      max_mes: { $max: "$total_reportes" },
      min_mes: { $min: "$total_reportes" },
      promedio_mensual: { $avg: "$total_reportes" },
      total_meses: { $sum: 1 }
    }
  },
  { $sort: { "_id": 1 } }
])

/*Multiples calculos */

/*Acá se realiza un script que permite obtener un análisis completo por departamento, realiza el contro de:
hurtos totales, calculo de porcentajes de cada tipo de hurto, identificación de aquellos municipio afectados y resume
mediante indicadores clave con el fin de obtener un "dashboard" regional. */

db.DatosAnalizados.aggregate([
  {
    $group: {
      _id: "$DEPARTAMENTO",
      total_hurtos: { $sum: 1 },
      porcentaje_automotores: {
        $avg: {
          $cond: [
            { $eq: ["$TIPO DE HURTO", "ARTÍCULO 239. HURTO AUTOMOTORES"] },
            1,
            0
          ]
        }
      },
      porcentaje_motocicletas: {
        $avg: {
          $cond: [
            { $eq: ["$TIPO DE HURTO", "ARTÍCULO 239. HURTO MOTOCICLETAS"] },
            1,
            0
          ]
        }
      },
      municipios_afectados: { $addToSet: "$MUNICIPIO" }
    }
  },
  {
    $project: {
      total_hurtos: 1,
      porcentaje_automotores: { $round: [{ $multiply: ["$porcentaje_automotores", 100] }, 2] },
      porcentaje_motocicletas: { $round: [{ $multiply: ["$porcentaje_motocicletas", 100] }, 2] },
      total_municipios: { $size: "$municipios_afectados" }
    }
  },
  { $sort: { total_hurtos: -1 } },
  { $limit: 10 }
])

/*Análisis temportal avanzado */

/*Con este script se contruye una serie tamporal anual en la que se calcula el crecimiento porcentual entre
años consecutivos, también muestra no solo cantidad, sino la tendencia y velocidad del cambio en la crminalidad */

db.DatosAnalizados.aggregate([
  {
    $addFields: {
      año: { $substr: ["$FECHA HECHO", 6, 4] }
    }
  },
  {
    $group: {
      _id: "$año",
      total_hurtos: { $sum: 1 }
    }
  },
  { $sort: { "_id": 1 } },
  {
    $group: {
      _id: null,
      años: { $push: { año: "$_id", total: "$total_hurtos" } }
    }
  },
  {
    $addFields: {
      años_con_crecimiento: {
        $reduce: {
          input: "$años",
          initialValue: { prev: null, result: [] },
          in: {
            prev: "$$this.total",
            result: {
              $concatArrays: [
                "$$value.result",
                [
                  {
                    año: "$$this.año",
                    total: "$$this.total",
                    crecimiento: {
                      $cond: [
                        { $eq: ["$$value.prev", null] },
                        null,
                        {
                          $round: [
                            {
                              $multiply: [
                                {
                                  $divide: [
                                    { $subtract: ["$$this.total", "$$value.prev"] },
                                    "$$value.prev"
                                  ]
                                },
                                100
                              ]
                            },
                            2
                          ]
                        }
                      ]
                    }
                  }
                ]
              ]
            }
          }
        }
      }
    }
  },
  { $unwind: "$años_con_crecimiento" },
  { $replaceRoot: { newRoot: "$años_con_crecimiento" } }
])

/*Análisis de modalidades de hurto */

/*Mediante este script se analiza una relación entre el tipo de hurto y las armas utilizadas, esto lo logra
calculando la distribución porcentual de cada arma dentro de cada modalidad, identificando patrones criminales específicos. */

db.DatosAnalizados.aggregate([
  {
    $match: {
      "ARMAS MEDIOS": { $ne: "NO REPORTADO" }
    }
  },
  {
    $group: {
      _id: {
        tipo_hurto: "$TIPO DE HURTO",
        arma_medio: "$ARMAS MEDIOS"
      },
      total_casos: { $sum: 1 },
      departamentos: { $addToSet: "$DEPARTAMENTO" }
    }
  },
  {
    $group: {
      _id: "$_id.tipo_hurto",
      modalidades: {
        $push: {
          arma_medio: "$_id.arma_medio",
          total_casos: "$total_casos",
          porcentaje: {
            $round: [
              {
                $multiply: [
                  { $divide: ["$total_casos", { $sum: "$total_casos" }] },
                  100
                ]
              },
              2
            ]
          }
        }
      },
      total_modalidades: { $sum: 1 }
    }
  },
  {
    $project: {
      modalidades: {
        $slice: [
          {
            $sortArray: {
              input: "$modalidades",
              sortBy: { total_casos: -1 }
            }
          },
          5
        ]
      },
      total_modalidades: 1
    }
  }
])
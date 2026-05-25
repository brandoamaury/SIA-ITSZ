const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
const PDFDocument = require("pdfkit");
const app = express();
const path = require("path");

app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, "..")));

/* CONEXIÓN POSTGRESQL */

const pool = new Pool({

    user: "postgres",
    host: "localhost",
    database: "itsz_portal",
    password: "123456",
    port: 5432

});

/* LOGIN */

app.post("/login", async(req,res)=>{

    const { matricula, password } = req.body;

    try{

        const resultado = await pool.query(

            "SELECT * FROM alumnos WHERE matricula=$1 AND password=$2",

            [matricula,password]

        );

        if(resultado.rows.length > 0){

            res.json({

                success:true,
                alumno:resultado.rows[0]

            });

        }else{

            res.json({

                success:false

            });

        }

    }catch(error){

        console.log("ERROR LOGIN:", error);

        res.json({

            success:false

        });

    }

});

/* REGISTRO */

app.post("/registro", async(req,res)=>{

    const {

        nombre,
        matricula,
        correo,
        semestre,
        salon,
        modalidad,
        password

    } = req.body;

    try{

        await pool.query(

            `INSERT INTO alumnos
            (nombre, matricula, correo, semestre, salon, modalidad, password)

            VALUES($1,$2,$3,$4,$5,$6,$7)`,

            [

                nombre,
                matricula,
                correo,
                semestre,
                salon,
                modalidad,
                password

            ]

        );

        res.json({

            success:true

        });

    }catch(error){

        console.log("ERROR REGISTRO:", error);

        res.json({

            success:false

        });

    }

});

/* SERVIDOR */

/* OBTENER CALIFICACIONES */

app.get("/calificaciones/:matricula", async(req,res)=>{

    const matricula = req.params.matricula;

    try{

        const resultado = await pool.query(

            `SELECT

            materias.nombre,
            materias.maestro,

            calificaciones.parcial1,
            calificaciones.parcial2,
            calificaciones.parcial3,
            calificaciones.final

            FROM calificaciones

            INNER JOIN materias

            ON calificaciones.materia_id = materias.id

            WHERE matricula=$1`,

            [matricula]

        );

        res.json(resultado.rows);

    }catch(error){

        console.log(error);

    }

});
/* GENERAR BOLETA PDF */

app.get("/boleta/:matricula", async(req,res)=>{

    const matricula = req.params.matricula;

    try{

        /* DATOS ALUMNO */

        const alumnoResultado = await pool.query(

            "SELECT * FROM alumnos WHERE matricula=$1",

            [matricula]

        );

        const alumno = alumnoResultado.rows[0];

        /* CALIFICACIONES */

        const materiasResultado = await pool.query(

            `SELECT

            materias.nombre,
            materias.maestro,

            calificaciones.final

            FROM calificaciones

            INNER JOIN materias

            ON calificaciones.materia_id = materias.id

            WHERE calificaciones.matricula = $1`,

            [matricula]

        );

        const materias = materiasResultado.rows;

        /* PDF */

        const doc = new PDFDocument();

        res.setHeader(

            "Content-Type",
            "application/pdf"

        );

        res.setHeader(

            "Content-Disposition",

            `attachment; filename=boleta_${matricula}.pdf`

        );

        doc.pipe(res);

        /* TITULO */

        doc

        .fontSize(20)

        .text("INSTITUTO TECNOLÓGICO SUPERIOR DE ZONGOLICA",{

            align:"center"

        });

        doc.moveDown();

        doc

        .fontSize(16)

        .text("BOLETA DE CALIFICACIONES",{

            align:"center"

        });

        doc.moveDown(2);

        /* DATOS */

        doc.fontSize(12);

        doc.text(`Nombre: ${alumno.nombre}`);

        doc.text(`Matrícula: ${alumno.matricula}`);

        doc.text(`Semestre: ${alumno.semestre}`);

        doc.text(`Modalidad: ${alumno.modalidad}`);

        doc.moveDown(2);

        /* TABLA */

        doc.fontSize(14);

        doc.text("Materias:",{

            underline:true

        });

        doc.moveDown();

        materias.forEach((materia)=>{

            doc.fontSize(12);

            doc.text(

                `${materia.nombre}

Profesor: ${materia.maestro}

Calificación Final: ${materia.final}

-----------------------------------`

            );

        });

        /* PROMEDIO */

        let suma = 0;

        materias.forEach((m)=>{

            suma += parseFloat(m.final);

        });

        const promedio =

        suma / materias.length;

        doc.moveDown();

        doc

        .fontSize(14)

        .text(

            `Promedio General: ${promedio.toFixed(2)}`,

            {

                align:"right"

            }

        );

        /* FINALIZAR */

        doc.end();

    }catch(error){

        console.log(error);

    }

});

/* KARDEX */

app.get("/kardex/:matricula", async(req,res)=>{

    const matricula = req.params.matricula;

    try{

        /* MATERIAS */

        const resultado = await pool.query(

            `SELECT

            materias.nombre,
            materias.creditos,

            calificaciones.final

            FROM calificaciones

            INNER JOIN materias

            ON calificaciones.materia_id = materias.id

            WHERE calificaciones.matricula = $1`,

            [matricula]

        );

        const materias = resultado.rows;

        /* ACTIVIDADES */

        const actividadesResultado = await pool.query(

            `SELECT *

            FROM actividades_complementarias

            WHERE matricula = $1`,

            [matricula]

        );

        const actividades = actividadesResultado.rows;

        /* PROMEDIO */

        let suma = 0;

        materias.forEach((m)=>{

            suma += parseFloat(m.final);

        });

        const promedio =

        suma / materias.length;

        /* CREDITOS */

        let creditos = 0;

        materias.forEach((m)=>{

            creditos += parseInt(m.creditos);

        });

        res.json({

            materias,
            promedio,
            creditos,
            actividades

        });

    }catch(error){

        console.log(error);

    }

});

app.listen(3000, ()=>{

    console.log("Servidor corriendo en puerto 3000");

});
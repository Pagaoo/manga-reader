const { Builder, Browser, By, until, Key } = require('selenium-webdriver');

async function startDriver() {
    let driver = new Builder()
    .forBrowser(Browser.EDGE)
    .build()

    try {
        await driver.manage().window().maximize()
        await driver.get("https://www.mangaread.org/")
       const searchText = await driver.executeAsyncScript(`
            // Esta função será executada no navegador.
            const callback = arguments[arguments.length - 1];

            //Elementos do formulário
            const overlay = document.createElement('div');
            const formContainer = document.createElement('div');
            const title = document.createElement('h2');
            const input = document.createElement('input');
            const button = document.createElement('button');

            // Define os textos e atributos
            title.textContent = 'Qual mangá você quer ler?';
            input.type = 'text';
            input.placeholder = 'Digite o nome aqui...';
            input.id = 'manga-input-overlay';
            button.textContent = 'Buscar';

            //CSS para estilizar
            Object.assign(overlay.style, {
                position: 'fixed', top: '0', left: '0', width: '100%', height: '100%',
                backgroundColor: 'rgba(0, 0, 0, 0.7)', zIndex: '9999', display: 'flex',
                justifyContent: 'center', alignItems: 'center'
            });
            Object.assign(formContainer.style, {
                padding: '30px', background: 'white', borderRadius: '10px',
                textAlign: 'center', boxShadow: '0 5px 15px rgba(0,0,0,0.3)'
            });
            Object.assign(input.style, {
                width: '300px', padding: '10px', fontSize: '16px',
                border: '1px solid #ccc', borderRadius: '5px', marginBottom: '15px'
            });
             Object.assign(button.style, {
                padding: '10px 20px', fontSize: '16px', cursor: 'pointer',
                border: 'none', borderRadius: '5px', background: '#007bff', color: 'white'
            });

            //Monta o formulário e o adiciona na página
            formContainer.append(title, input, button);
            overlay.appendChild(formContainer);
            document.body.appendChild(overlay);
            input.focus(); // Coloca o cursor piscando no campo de texto

            //Define o que acontece quando o botão é clicado ou Enter é pressionado
            const submitSearch = () => {
                const mangaName = input.value;
                document.body.removeChild(overlay); // Remove o formulário da tela
                callback(mangaName); // Envia o nome do mangá de volta para o script Node.js
            };

            button.onclick = submitSearch;
            input.onkeydown = (event) => {
                if (event.key === 'Enter') {
                    submitSearch();
                }
            };
        `);

        if(!searchText || searchText.trim() === "") {
            console.log("Nenhuma busca iniciada")
            return
        }
        await driver.sleep(2500)
        await searchManga(driver, searchText)
    } finally {
        await driver.quit()
    }
}

async function searchManga(driver, searchText) {
    let searchIcon = await driver.findElement(By.css(".open-search-main-menu"))
    await searchIcon.click()

    let searchInpuntSelector = By.css("input[placeholder='Search...']")
    await driver.wait(until.elementIsVisible(
        driver.findElement(searchInpuntSelector)
    ), 5000)

    let searchMangaInput = await driver.findElement(searchInpuntSelector)
    await searchMangaInput.sendKeys(searchText, Key.ENTER)

    let foundSearchs = By.css(".search-wrap")
    await driver.wait(until.elementIsVisible(
        driver.findElement(foundSearchs)
    ), 5000)

    let resultTitles = By.css(".search-wrap h1.h4")
    await driver.wait(until.elementLocated(resultTitles), 5000)

    let mangaTitle = await driver.findElement(resultTitles)
    let titleText = await mangaTitle.getText()

    const titleParts = titleText.trim().split(' ')
    const resultNumTitle = parseInt(titleParts[0]) //pegar o número de resultados de quantos titulos achou

    if (isNaN(resultNumTitle) || resultNumTitle === 0) {
        console.log("Nenhum resultado encontrado")
        return
    }

    let mangaTitlesLocators = By.css(".search-wrap h3.h4 a")
    let allMangaTitles = await driver.findElements(mangaTitlesLocators)
    console.log(`Encontrei ${allMangaTitles.length} mangas`)

    for(let i=0; i < allMangaTitles.length; i++) {
        let currentElement = allMangaTitles[i]
        let currentText = await currentElement.getText()

        if(currentText.trim().toLowerCase() === searchText.toLowerCase()) {
            await currentElement.click()
            break
        }
    }

    let btnReverseChapOrderLocator = By.css(".btn-reverse-order")
    await driver.wait(until.elementLocated(btnReverseChapOrderLocator), 5000)
    let reverseBtn = await driver.findElement(btnReverseChapOrderLocator)
    await driver.executeScript("arguments[0].scrollIntoView(true);", reverseBtn)
    await driver.sleep(1000)
    await reverseBtn.click()
    console.log("Ordem dos capitulos invertida")
    await driver.sleep(3000)

    let chaptersLocator = By.css("li.wp-manga-chapter a")
    await driver.wait(until.elementLocated(chaptersLocator), 5000)
    let allChapters = await driver.findElements(chaptersLocator)
    let chaptersCount = allChapters.length
    console.log(`Achei ${chaptersCount} capitulos`)

    if (chaptersCount > 0) {
        let firstChapter = allChapters[0]
        await firstChapter.click()
    } else {
        console.log("Nenhum capitulo encontrado")
        return 0
    }

    for (let i = 2; i <= chaptersCount; i++) {
        try {
            await driver.wait(until.elementLocated(By.css(".reading-content")), 15000)
            console.log(`Lendo cap ${i-1}...`)

            let pageLocator = By.css(".reading-content .page-break.no-gaps")
            let allPages = await driver.findElements(pageLocator)
            let pageCount = allPages.length
            console.log(`Esse cap tem ${pageCount} páginas`)

            for (let scroll = 0; scroll < pageCount; scroll++) {
                let currentPage = allPages[scroll]
                await driver.executeScript("arguments[0].scrollIntoView({ behavior: 'smooth', block: 'center' });", currentPage)
                await driver.sleep(500)
            }
            console.log("Fim do capitulo")

            if(i <= chaptersCount) {
                const wantToContinueReading = await askToContinue(driver)
                if(!wantToContinueReading) {
                    console.log("Leitura interrompida pelo usuário")
                    break
                }
            }

            let nextBtn = await driver.findElement(By.css(".nav-links .nav-next a"))
            await driver.sleep(1500)
            await driver.executeScript("arguments[0].click();", nextBtn);
        } catch (error) {
            console.error(error)
            break
        }
    }
}

async function askToContinue(driver) {
    console.log("Aguardando decisão do usuário...");
    const userChoice = await driver.executeAsyncScript(`
        const callback = arguments[arguments.length - 1];
        
        //Elementos do pop-up
        const overlay = document.createElement('div');
        const dialog = document.createElement('div');
        const question = document.createElement('h3');
        const continueBtn = document.createElement('button');
        const stopBtn = document.createElement('button');

        question.textContent = 'Deseja ir para o próximo capítulo?';
        continueBtn.textContent = 'Continuar';
        stopBtn.textContent = 'Parar';

        //CSS inline
        Object.assign(overlay.style, {
            position: 'fixed', top: '0', left: '0', width: '100%', height: '100%',
            backgroundColor: 'rgba(0, 0, 0, 0.7)', zIndex: '99999', display: 'flex',
            justifyContent: 'center', alignItems: 'center'
        });
        Object.assign(dialog.style, {
            padding: '20px 30px', background: 'white', borderRadius: '8px', textAlign: 'center'
        });
        Object.assign(continueBtn.style, {
            padding: '10px 20px', margin: '10px', cursor: 'pointer', border: 'none',
            borderRadius: '5px', background: '#28a745', color: 'white', fontSize: '16px'
        });
        Object.assign(stopBtn.style, {
            padding: '10px 20px', margin: '10px', cursor: 'pointer', border: 'none',
            borderRadius: '5px', background: '#dc3545', color: 'white', fontSize: '16px'
        });

        //Monta e adiciona o pop-up na página
        dialog.append(question, continueBtn, stopBtn);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        //O que cada botão faz
        continueBtn.onclick = () => {
            document.body.removeChild(overlay);
            callback(true); // Retorna 'true' se clicar em Continuar
        };
        stopBtn.onclick = () => {
            document.body.removeChild(overlay);
            callback(false); // Retorna 'false' se clicar em Parar
        };
    `);
    return userChoice;
}

startDriver()

